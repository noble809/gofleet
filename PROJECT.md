# GoFleet — Project Overview

> Premium car rental in France and England. A portfolio piece and class project.
> Last updated: 23 Nov 2026

| | |
|---|---|
| **Status** | Design first pass done; build not started |
| **Design** | [Figma file](https://www.figma.com/design/ptrsBvQiPyTMhgcIxYQYQZ) |
| **Brief** | `Car Rental Platform Project Brief.pdf` (project files) |
| **Repository** | Not created yet |

---

## 1. Overview

GoFleet is a fictional premium car rental company that runs its own fleet of 15 cars across branches in France and England. The website lets customers browse the fleet, check availability for their dates, and book and pay online, collecting the car at a branch or having it delivered. Staff and admins run the fleet and bookings from a dashboard.

The site is bilingual (English and French) and prices are shown in the local currency: **GBP (£) for England** and **EUR (€) for France**.

## 2. Goals

1. **Book without calling.** A customer can find a free car, book it and pay in full online in a few minutes.
2. **Never double-book.** Overlapping bookings for the same car are rejected by the database, even when two requests arrive at once.
3. **Feel premium.** The look, copy and flow match a high-end rental brand, on desktop and mobile.
4. **Work in two markets.** Full English and French content, with correct currency per country.
5. **Give staff control.** Role-based access to manage cars, bookings and availability.
6. **Be portfolio-ready.** Deployed at a public URL with a seeded demo fleet, clean code and a readable README.

## 3. Features (v1)

### Customer site
- Home page with search (branch or delivery address, pickup and return dates).
- Fleet listing with filters (category, seats, transmission, price), showing only cars free for the chosen dates.
- Car detail page: photos, specs, description, daily price, availability.
- Multi-step booking: dates and place → extras → driver and licence → Stripe checkout → confirmation.
- Pickup and return at the **same branch**, or **delivery** to the customer's address (the design proposes within 25 km of a branch).
- Extras (shown in the design): additional driver, child seat, sat nav, unlimited mileage, comprehensive insurance.
- Account sign-up and log-in, or **guest checkout**.
- "My bookings": upcoming and past bookings, with status.
- Language and currency switch (EN · £ / FR · €).

### Staff and admin
- Dashboard: today's pickups, returns and deliveries; booking overview.
- Booking management: confirm, cancel, mark picked up / returned / out for delivery.
- Fleet management: add, edit, hide cars; set daily price per category or car.
- Availability: block cars for maintenance; calendar view of the fleet.

## 4. User roles

| Role | Can do |
|---|---|
| **Guest** | Browse fleet, book and pay without an account (booking managed by email reference). |
| **Customer** | Everything a guest can, plus save details and see their own bookings. Cannot see anyone else's bookings. |
| **Staff** | See all bookings; change booking status (confirm, cancel, picked up, returned, delivery). |
| **Admin** | Everything staff can, plus manage cars, prices, branches and maintenance blocks. |

Every driver must provide a valid **driving licence** before a booking is confirmed.

## 5. Booking flow

```
Search (branch or delivery, dates)
  → Fleet listing (only free cars)
    → Car detail
      → 1. Dates & place      (branch pickup or delivery address)
      → 2. Extras             (optional add-ons)
      → 3. Driver & licence   (contact details, licence details, sign up or continue as guest)
      → 4. Checkout           (Stripe, full amount)
        → Confirmation        (booking reference, e.g. GF-PAR-24817, plus email)
```

Rules:
- Availability is checked at search time **and again** when the booking is created; the database constraint is the final guard.
- A car is free if it has no overlapping booking or maintenance block for the period.
- A booking is held as `pending` while the customer pays, then becomes `confirmed` when Stripe reports success. Unpaid holds expire (proposed: 15 minutes).
- The total price is stored on the booking, so later price changes don't affect it.

Booking statuses (proposed): `pending` → `confirmed` → `out_for_delivery` (delivery only) → `picked_up` → `returned`, plus `cancelled`.

## 6. Pricing and currency

- Price is **per day** and depends on the **car category** (SUV, luxury, electric, van). An admin can override the price for an individual car.
- Total = daily price × number of days + extras + delivery fee (if any).
- **Full payment at booking** through Stripe Checkout or Payment Element.
- Currency follows the **country of the branch** (or delivery address): England in GBP, France in EUR. There is no live currency conversion; each car has a price set in its own currency.
- Prices are shown with VAT included, formatted per locale (`£700` / `816 €`).
- All prices in the Figma file are placeholders.

## 7. Internationalisation (i18n)

- Languages: **English** (default for England) and **French** (default for France).
- URL prefix per language: `/en/...` and `/fr/...`, with a language switch in the nav bar.
- All UI strings live in translation files; car descriptions and other content stored in both languages.
- Dates, numbers and currency formatted with `Intl` per locale (`en-GB`, `fr-FR`).
- Confirmation emails sent in the customer's chosen language.
- Admin screens are **English only** for v1.

## 8. Design system

Source of truth: [Figma file](https://www.figma.com/design/ptrsBvQiPyTMhgcIxYQYQZ) — pages *Foundations*, *Desktop screens*, *Components*, *Mobile*.

**Colour**

| Token | Hex | Use |
|---|---|---|
| Ink | `#0F1115` | Dark backgrounds, primary text |
| Ivory | `#F7F4EE` | Light backgrounds |
| Gold | `#B8925A` | Accents, primary actions, highlights |

**Type**
- Headings: **Playfair Display**
- Body and UI: **DM Sans**
- 14 text styles, plus colour and spacing variables ("GoFleet Color", "GoFleet Space") and 2 effect styles.

**Layout:** desktop frames at 1440 px wide, mobile at 390 px.

**Components:** Button, Logo, Language switch, Car visual, Chip, Input, Step indicator, Nav bar, Car card, Booking summary, Footer, Admin sidebar.

Branches, prices and images in the design are placeholders.

## 9. Pages

### Customer (designed in EN and FR)
| # | Page | Route (proposed) |
|---|---|---|
| 01 / 02 | Home (EN £) / Accueil (FR €) | `/en`, `/fr` |
| 03 | Fleet listing with filters | `/[lang]/fleet` |
| 04 | Car detail | `/[lang]/fleet/[car]` |
| 05 | Booking — Dates & place | `/[lang]/book/[car]/dates` |
| 06 | Booking — Extras | `/[lang]/book/[car]/extras` |
| 07 | Booking — Driver & licence | `/[lang]/book/[car]/driver` |
| 08 | Checkout — Stripe payment | `/[lang]/book/[car]/checkout` |
| 09 | Booking confirmed | `/[lang]/booking/[ref]` |
| 10 | Account — Sign up | `/[lang]/account/signup` |
| 10b | Account — My bookings | `/[lang]/account/bookings` |

### Admin (EN only)
| # | Page | Route (proposed) |
|---|---|---|
| 11 | Dashboard | `/admin` |
| 12 | Fleet & availability | `/admin/fleet` |

### Mobile (390 px)
M1 Home (EN and FR), M2 Fleet listing, M3 Checkout, M4 Car detail, M5 Dates & place, M6 Extras, M7 Driver & licence, M8 Booking confirmed.

### Not designed yet (needed)
Log in, password reset, guest booking lookup, admin bookings list and booking detail, admin car edit form, legal pages (terms, privacy, cookies), 404 and error states.

## 10. Tech stack — *proposal, not decided*

| Layer | Proposal | Why |
|---|---|---|
| Frontend | **React + Vite + TypeScript**, React Router | Matches the brief; fast to build and well known. |
| Styling | **Tailwind CSS** with the Figma tokens as theme values | Quick to match the design exactly. |
| i18n | **react-i18next** | Mature, handles plurals and namespaces. |
| Backend | **Supabase** (Postgres, Auth, Row Level Security, Storage) | Database, auth and file storage in one free tier. |
| Payments | **Stripe Checkout** + a webhook in a **Supabase Edge Function** | Stripe hosts the card form; the webhook confirms bookings server-side. |
| Email | **Resend** (or Supabase SMTP) | Booking confirmations in EN/FR. |
| Hosting | **Vercel** (frontend) + Supabase cloud | Free tier, preview deploys per branch. |

Alternative worth weighing: **Next.js** instead of Vite, for server-rendered, SEO-friendly public pages and built-in API routes for the Stripe webhook.

### Data model (draft, extends the brief)

| Table | Key columns |
|---|---|
| `branches` | id, name, country (`GB`/`FR`), currency, address, delivery_radius_km |
| `cars` | id, branch_id, make, model, category, seats, transmission, fuel, daily_price, currency, photos, description_en, description_fr, is_active |
| `extras` | id, code, name_en, name_fr, price, currency, pricing (`per_day`/`per_booking`) |
| `bookings` | id, reference, car_id, user_id (nullable for guests), guest_email, period (tstzrange), pickup_type (`branch`/`delivery`), delivery_address, status, total_price, currency, stripe_payment_id, locale, created_at |
| `booking_extras` | booking_id, extra_id, price_snapshot |
| `drivers` | id, booking_id, full_name, licence_number, licence_country, licence_expiry, date_of_birth |
| `maintenance_blocks` | id, car_id, period, reason |
| `profiles` | id (auth.users), full_name, phone, role (`customer`/`staff`/`admin`), preferred_locale |

**No double-booking:** an exclusion constraint on `bookings (car_id WITH =, period WITH &&)` for active statuses, so overlapping rows fail in the database.

## 11. Definition of done (v1)

- A customer picks dates, sees only free cars, and completes a paid booking in English or French.
- Two overlapping bookings for the same car are rejected by the database.
- Prices show in £ for England and € for France.
- Guest and signed-in bookings both work; customers only see their own bookings.
- Staff change a booking's status and the customer sees the update.
- Admins add or edit a car and block dates for maintenance.
- Deployed at a public URL with a seeded demo fleet of 15 cars, using Stripe test mode.

## 12. Open questions

1. **Scope vs. the original brief.** The brief listed Stripe payments, licence checks and multiple branches as "later". They are now in v1. Confirm this, and whether deposits are still out of scope.
2. **Branches.** Which real branches (the design uses London King's Cross, Heathrow, Manchester Piccadilly, Paris Gare de Lyon, Paris CDG, Lyon Part-Dieu, Nice as placeholders)? How are the 15 cars split between them?
3. **Licence check.** Is it enough to collect licence details, or do we need a photo upload? Is real verification out of scope for a class project?
4. **Delivery.** Fee model (flat, per km, free above a threshold) and radius (design says 25 km). Is collection from the customer at the end also offered?
5. **Extras.** Final list and prices; are insurance options required or optional?
6. **Cancellation and refunds.** Can customers cancel online? What refund policy, and does it go through Stripe refunds?
7. **Driver rules.** Minimum age, young-driver fee, licence held for how long?
8. **Cross-border.** Can a car booked in England be driven to France (or vice versa)?
9. **Guest bookings.** How does a guest view or change a booking: email link, or reference plus email?
10. **Tech stack.** Vite SPA or Next.js? Any course requirements (language, framework, hosting)?
11. **Photos.** Real car photos or licensed stock for the demo? The design uses placeholder art and one AI-generated hero image.
12. **Legal.** Terms, privacy policy and cookie banner (GDPR / UK GDPR) — full pages or placeholders for the portfolio?
