# GoFleet — Design system & UI spec

| | |
|---|---|
| **Source of truth** | [Figma file](https://www.figma.com/design/ptrsBvQiPyTMhgcIxYQYQZ) |
| **Figma pages** | 🎨 Foundations · 🖥 Desktop screens · 🧩 Components · 📱 Mobile |
| **Status** | First full design pass, 23 Nov 2026 |
| **Related** | `PROJECT.md` (scope, features, stack) |

This document describes what is in the Figma file so it can be built in code. The Figma file is the reference for anything visual. If the file and this document disagree, the file wins; update this document when that happens.

---

## 1. Design principles

1. **Premium and quiet.** The site uses dark ink, warm ivory and one gold accent. It relies on space and serif headlines, and avoids gradients, bright colours and busy layouts.
2. **Price is always clear.** Every car shows its daily price, and the booking summary shows the running total at every step. Prices use the visitor's local currency: £ for England and € for France.
3. **Booking takes four steps.** The steps are dates & place, extras, driver & licence, then payment. A booking summary stays visible next to the form (desktop) or as a bar at the bottom (mobile).
4. **The same components everywhere.** Every screen is assembled from the components in §6.

---

## 2. Colour

Defined as Figma variables in the collection **GoFleet Color**. Name the code tokens the same way, for example `--color-ink`.

### Core palette

| Token | Hex | Use |
|---|---|---|
| `color/ink` | `#0F1115` | Primary text, dark sections (hero, footer, admin sidebar), primary buttons |
| `color/ink2` | `#1A1D23` | Dark surface, one step lighter than ink |
| `color/ink3` | `#262A32` | Active nav item on dark, dark cards |
| `color/ivory` | `#F7F4EE` | Page background |
| `color/sand` | `#EEE8DD` | Alternate section background, segmented-control track, quantity buttons |
| `color/white` | `#FFFFFF` | Cards, inputs, panels |
| `color/gold` | `#B8925A` | Brand accent: high-emphasis CTA fill, selected option border, icons, focus ring |
| `color/goldLight` | `#D9BD8C` | Gold text on dark backgrounds (overlines, footer headings); "Booked" bars |
| `color/goldSoft` | `#F4EBDC` | Selected option background, tags, highlighted date range, info banners |
| `color/muted` | `#6B6F76` | Secondary text on light backgrounds |
| `color/mutedLight` | `#9A9EA5` | Secondary text on dark backgrounds |
| `color/line` | `#E4DED3` | Borders and dividers on light backgrounds |
| `color/lineDark` | `#2E323B` | Borders and dividers on dark backgrounds |

### Status colours

| Token | Hex | Paired background | Use |
|---|---|---|---|
| `color/success` | `#2F7A55` | `color/successSoft` `#E3F1E9` | Available, confirmed, verified, payment done |
| `color/electric` | `#3A6B8C` | `color/electricSoft` `#E2EDF4` | "Out for delivery"; electric car artwork |
| `color/danger` | `#B4443A` | `color/dangerSoft` `#F7E4E1` | Errors, maintenance, blocked dates |

### Status badges (admin and account)

| Status | Background | Text |
|---|---|---|
| Confirmed / Available | successSoft | success |
| Out for delivery | electricSoft | electric |
| Licence check / Booked | goldSoft | ink |
| On rent | ink | white |
| Returned / Completed | sand | muted |
| Maintenance | dangerSoft | danger |

---

## 3. Typography

Two Google Fonts are used:
- **Playfair Display** for display text, headings and large prices.
- **DM Sans** for everything else.

Defined as Figma text styles. Line height is a percentage of the font size. Letter spacing is in px.

| Style | Font | Weight | Size | Line height | Letter spacing | Use |
|---|---|---|---|---|---|---|
| `Display/XL` | Playfair Display | 400 | 72 | 105% | -1.5 | Homepage hero headline |
| `Display/L` | Playfair Display | 400 | 52 | 110% | -1 | Page titles ("Our fleet", car name, confirmation) |
| `Heading/L` | Playfair Display | 400 | 36 | 115% | -0.5 | Section titles; mobile page titles |
| `Heading/M` | Playfair Display | 400 | 28 | 120% | -0.3 | Card titles, booking summary car name |
| `Heading/S` | DM Sans | 600 | 20 | 130% | 0 | Car name on cards, panel titles |
| `Title` | DM Sans | 600 | 16 | 140% | 0 | List titles, field values in search, totals label |
| `Body/L` | DM Sans | 400 | 18 | 155% | 0 | Hero sub-headline, intros |
| `Body/M` | DM Sans | 400 | 16 | 150% | 0 | Default body text, input values |
| `Body/S` | DM Sans | 400 | 14 | 145% | 0 | Secondary text, table cells |
| `Body/S Medium` | DM Sans | 500 | 14 | 145% | 0 | Nav links, chips, emphasised small text |
| `Caption` | DM Sans | 400 | 12 | 140% | 0 | Input labels, helper text, badges |
| `Overline` | DM Sans | 600 | 12 | 130% | 1.8, UPPERCASE | Eyebrows above headings, categories, table headers |
| `Price/L` | Playfair Display | 500 | 32 | 110% | 0 | Daily price on cards, totals |
| `Button` | DM Sans | 600 | 15 | 120% | 0.2 | Button labels |

Mobile uses the same styles. Hero headline and page titles step down to `Heading/L` (36).

---

## 4. Spacing, radii and elevation

### Spacing scale (collection **GoFleet Space**)

`4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96` (tokens `space/4` … `space/96`)

Common usage:
- Section padding on desktop: 96 px top and bottom, 80 px sides.
- Card padding: 24 to 32 px.
- Gap between cards in a grid: 24 px. Gap inside a form: 16 to 20 px.
- Mobile: 20 px side padding, 16 to 24 px gaps.

### Radii

| Token | Value | Use |
|---|---|---|
| `radius/sm` | 6 | Small tags, admin tag, calendar bars |
| — | 8 | Buttons, inputs, table rows, segmented control items |
| `radius/md` | 12 | Option cards, upload zones, small tiles |
| — | 16 | Cards, panels, search panel |
| `radius/lg` | 20 | Large booking card, gallery image |
| `radius/pill` | 999 | Chips, badges, language switch, search summary bar |

### Elevation (Figma effect styles)

| Style | Value | Use |
|---|---|---|
| `Elevation/Card` | `0 12px 32px -8px rgba(15,17,21,0.08)` | Car cards, booking summary |
| `Elevation/Floating` | `0 24px 60px -12px rgba(15,17,21,0.16)` | Hero search panel, car detail booking card, admin edit drawer |

Borders are `1px solid color/line` on most white cards. Selected option cards use a `1.5px color/gold` border on a `goldSoft` background.

---

## 5. Layout and breakpoints

| Breakpoint | Frame width in Figma | Content |
|---|---|---|
| Desktop | 1440 | 80 px side margins, so content is 1280 px wide |
| Tablet | 834 | 32 px side margins, 2-column card grids, booking card stacks under the car details |
| Mobile | 390 | 20 px side margins, so content is 350 px wide |

Suggested code breakpoints: `< 640` mobile, `640–1023` tablet (see the 📟 Tablet page), `≥ 1024` desktop.

Key desktop layouts:
- **Fleet listing:** filter sidebar 300 px, a 32 px gap, then the results grid. Three cards of 300 px per row with 24 px gaps. Cards wrap.
- **Car detail and booking steps:** a main column that fills the space, a 48 px gap, then a 400 px right column (booking card or booking summary).
- **Admin:** sidebar 256 px, main area with 32 px padding. The fleet editor adds a 380 px drawer on the right.
- **Mobile booking:** a single column, a 4-segment progress bar under the header, and a white bar fixed to the bottom showing the total and the main button.

---

## 6. Components

All of these are on the **🧩 Components** page. In code, build them as reusable components with the same names.

| Component | Variants / properties | Notes |
|---|---|---|
| **Button** | `Variant`: Primary (ink fill), Gold (gold fill, ink text), Secondary (ink outline), Ghost (text only), On dark (white outline). Text prop `Label` | Padding 15/26, radius 8. Use Gold for the single most important action on a screen (hero search, "Continue", "Pay"). |
| **Logo** | `Theme`: Dark, Light | "GoFleet" in Playfair with a gold full stop. |
| **Language & currency switch** | `Locale`: EN, FR × `Theme`: Light, Dark | Pill with a globe icon and two segments, `EN · £` and `FR · €`. The active segment is filled (ink on light, white on dark). Changing it switches **language and currency together**. |
| **Car visual** | `Body`: Luxury, SUV, Electric, Van | Placeholder artwork on a warm gradient. Replace with photos (see §8). |
| **Chip** | `State`: Default, Selected. Text prop `Label` | Filters, category tabs. Selected = ink fill, white text. |
| **Input** | `State`: Default, Focused (gold 1.5 px border), Error (danger border + helper text). Text props `Label`, `Value` | Label above the field in `Caption`/muted. |
| **Step** | `State`: Done (gold dot with a check mark), Current (ink dot), Upcoming (outlined). Text props `Number`, `Label` | Used in the booking stepper. Connector lines are gold up to the current step and `line` colour after it. |
| **Nav bar** | `Theme`: Light (ivory, bottom border), Dark (transparent over the hero) | Logo · Our fleet, Locations, Delivery, Business · language switch · Sign in · CTA button. |
| **Car card** | Text props `Category`, `Name`, `Seats`, `Transmission`, `Energy`, `Price`, `Per` | Car visual, category overline and rating, name, spec row with icons, divider, then price + "View car". The nested Car visual `Body` is swapped to match the category. |
| **Booking summary** | — | 400 px card: car visual, car name, pick-up, return, duration, line items, total, Stripe note. Line items can be hidden (step 1 shows only the rental). |
| **Footer** | — | Ink background: brand and tagline, then Rent / Help / Company columns, then legal line, Stripe note and language switch. |
| **Admin sidebar** | — | Ink, 256 px: logo + "Staff" tag, then Dashboard, Bookings, Fleet, Availability, Branches, Customers, Settings, with the signed-in user at the bottom. |

Patterns built from these components (not separate Figma components yet):
- **Hero search panel:** "Collect at a branch / Deliver to my address" tabs, then Branch, Pick-up, Return and Category fields with dividers between them, then a Gold "Search cars" button.
- **Option card:** a radio button with an icon, title and description. Used for collect or deliver, protection level and account choice.
- **Quantity stepper:** a pill with − / value / + buttons. Used for extras.
- **Calendar range picker:** weeks start on Monday. Start and end dates are ink circles, and the days in between have a goldSoft band.
- **Upload zone:** a dashed border while empty. After upload it turns successSoft with the file name. Used for the front and back of the licence.
- **Status badge:** see §2.
- **Branch map (home → Locations, screen 13):** OpenStreetMap tiles toned with the `--map-tiles-filter` theme token (muted in light, inverted in dark). Gold pins with a surface ring and a 44 px hit area; each branch's delivery radius as a dashed `text/accent` circle with a legend below the map. Popups and zoom buttons use surface, border and text tokens. The cards beside it hold the same information, so the map is never the only way to find a branch.
- **Availability timeline (admin):** one lane per car and one column per day, with bars for Booked (goldLight), On rent (ink) and Maintenance (danger). Today's column is highlighted.

### Icons
Line icons in the Lucide style: 24 px grid, 1.75 px stroke, round caps and joins. Shown at 14–22 px. Icons are gold (`#B8925A`) when decorative in forms, and muted or ink elsewhere. In code, use **lucide-react** (or the matching set) rather than exporting SVGs from Figma.

---

## 7. Language and currency

- There are two locales, and each one fixes the currency: **EN → GBP £** (England branches) and **FR → EUR €** (France branches).
- Price format:
  - EN: `£145`, `£1,500`, `£700.00`.
  - FR: `169 €`, `1 750 €`, `816,00 €`. The FR format puts a space before €, uses a space as the thousands separator and a comma for decimals.
- Date format:
  - EN: `Fri 11 Dec, 10:00`.
  - FR: `ven. 11 déc., 10:00`.
  - Both use 24-hour time. Calendars start on Monday in both locales.
- The prices in the design are sample values, not a conversion rate. Each car stores a GBP rate and a EUR rate; the admin fleet editor has both fields. Example: Range Rover Sport is £145 or 169 € per day.
- French copy is longer than English. Let text wrap rather than truncate. The FR fleet cards hide the transmission spec to fit; in code, let the spec row wrap instead.
- Use `Intl.NumberFormat` and `Intl.DateTimeFormat` with `en-GB` and `fr-FR`.

---

## 8. Imagery

- **Hero image:** an AI-generated photo (Figma AI) of a dark luxury SUV on a cobbled street at dusk. It sits under a left-to-right ink gradient (96% → 15% opacity) so the headline stays readable. It is reused on the sign-up page. Replace it with a licensed or commissioned photo before publishing.
- **Car images:** the `Car visual` component is placeholder artwork (one silhouette per category on a warm sand gradient). For production, use studio photos of each car:
  - side or three-quarter view;
  - a consistent light backdrop;
  - landscape 16:9 crops;
  - at least 1440 px wide for the detail page.
- The car detail gallery has placeholder thumbnails (Exterior, Interior, Boot, Dashboard, 360° view).
- **In code:** drop `src/assets/cars/<car slug>.jpg` (main / exterior) and `src/assets/hero.jpg`; extra gallery views go in `src/assets/cars/<car slug>/interior.jpg`, `boot.jpg`, `dashboard.jpg`. `src/lib/images.ts` picks them up at build time. Photos stored on the car (`photos`) win; no file keeps the placeholder art. Once a car has photos, the gallery shows one thumbnail per photo (no placeholders, no 360° view). Home category tiles take `src/assets/categories/<suv|luxury|electric|van>.jpg`, the Delivery section `src/assets/delivery.jpg` and the 404 page `src/assets/not-found.jpg`. See `src/assets/cars/README.md` for the file names.

---

## 9. Screens

### 🖥 Desktop screens (1440)

English row (y = 0) and French row (y = 4400):

| # | English | French |
|---|---|---|
| 01 / 02 | Home — EN (£) | Accueil — FR (€) |
| 03 | Fleet listing — filters | Flotte — filtres |
| 04 | Car detail — Range Rover Sport | Fiche voiture |
| 05 | Booking — Dates & place | Réservation — Dates & lieu |
| 06 | Booking — Extras | Réservation — Options |
| 07 | Booking — Driver & licence (guest or sign in) | Réservation — Conducteur & permis |
| 08 | Checkout — Stripe payment | Paiement — Stripe |
| 09 | Booking confirmed | Réservation confirmée |
| 10 | Account — Sign up | Compte — Inscription |
| 10b | Account — My bookings | Compte — Mes réservations |
| 11 | Admin — Dashboard | English only |
| 12 | Admin — Fleet & availability (with edit drawer) | English only |

Third row (y = 7400), English only for now:

| # | Screen |
|---|---|
| 13 | Locations — map with branch pins, branch cards, delivery section |
| 14 | Booking — Delivery address step (address form and delivery time slots) |
| 15 | Help & FAQ — search, topic chips, accordion, contact block |
| 16 | Business accounts — benefits and request form (England £ / France €) |
| 17 | Admin — Booking detail (timeline, payment, licence check, actions) |
| 18 | Admin — Customers (table and profile panel) |
| 19 | Admin — Branches (7 branch cards, cars on site, bookings toggle) |
| 20 | Admin — Settings (pricing per category in £ and €, delivery fees, policies) |

### 📱 Mobile (390)

M1 Home (EN) · M1 FR Accueil · M2 Fleet listing · M3 Stripe checkout · M4 Car detail · M5 Dates & place · M6 Extras · M7 Driver & licence · M8 Confirmation

### 📟 Tablet (834)

T1 Home · T2 Fleet listing (filters collapse into a "Filters" chip) · T3 Car detail (booking card under the specs)

### Sample content used in the design

These values are placeholders.
- **Branches:**
  - England: London King's Cross, London Heathrow, Manchester Piccadilly.
  - France: Paris Gare de Lyon, Paris CDG, Lyon Part-Dieu, Nice Côte d'Azur.
- **Delivery:** within 25 km of a branch.
- **Opening hours:** 7:00–22:00.
- **Sample bookings:**
  - EN: Range Rover Sport, 11–15 Dec 2026. 4 × £145 + full protection £96 + child seat £24 = **£700**.
  - FR: 4 × 169 € + 112 € + 28 € = **816 €**.
- **Protection levels:**
  - Basic: included, £1,500 excess.
  - Plus: +£14/day, £500 excess.
  - Full: +£24/day, no excess.
- **Extras:** child seat £6/day, additional driver £10/day, sat nav £5/day, unlimited mileage £15/day.

---

## 10. Booking flow and states

1. **Dates & place.** Choose collect or deliver, then branch (or address), then the date range and times. An availability banner confirms the car is free.
2. **Extras.** Choose a protection level (Full is marked "Recommended"), then extras with quantity.
3. **Driver & licence.** Choose "Book as a guest" or "Sign in". Then enter the main driver's details, then the licence: number, issuing country, dates and a photo of each side. The required checkbox confirms the driver has held a licence for 3+ years. "Create an account" is optional.
4. **Payment.** The Stripe Payment Element with Card, Apple Pay and Google Pay. Two checkboxes: billing address and terms. The Gold button reads "Pay £700.00 securely". A 3-D Secure note sits underneath.
5. **Confirmation.** Booking reference, next steps, receipt line, "Manage booking" and "Add to calendar".

States to build that the design only partly covers:
- Loading, skeletons and empty results.
- Car unavailable for the chosen dates.
- Payment failed or declined (use Input `Error` and a dangerSoft banner).
- Licence rejected by staff.
- Admin empty states.

---

## 11. Accessibility

Contrast ratios checked against WCAG 2.1 AA:

| Pair | Ratio | Result |
|---|---|---|
| ink on ivory | 17.2 : 1 | ✅ |
| white on ink | 18.9 : 1 | ✅ |
| muted `#6B6F76` on ivory / white | 4.6 / 5.1 : 1 | ✅ body text |
| mutedLight `#9A9EA5` on ink | 7.0 : 1 | ✅ |
| goldLight on ink | 10.5 : 1 | ✅ |
| ink on gold (Gold button) | 6.6 : 1 | ✅ |
| success / electric / danger on their soft backgrounds | 4.5 / 4.8 / 4.5 : 1 | ✅ just passes |
| **gold `#B8925A` text on ivory / white** | **2.6 / 2.9 : 1** | ❌ fails for text |
| **mutedLight `#9A9EA5` text on ivory** | **2.5 : 1** | ❌ fails for text |

Fixes to apply in code. Figma uses gold as text in overlines, "Reset all" and some badges:
- Add a text token **`color/goldText` = `#86663A`** (4.8 : 1 on ivory, 5.3 : 1 on white). Use it whenever gold is used as text on a light background. Keep `#B8925A` for fills, borders and icons.
- Use `muted` rather than `mutedLight` for any text on light backgrounds.

Other requirements:
- Visible focus state on every interactive element: 2 px gold outline with a 2 px offset (matches the Input `Focused` variant).
- Minimum touch target 44 × 44 px on mobile. This affects the quantity stepper buttons and calendar days.
- Never show status by colour alone; badges always carry a text label.
- Pair every form field with a real `<label>`. Errors use text + icon + `aria-describedby`.
- Hero text sits on the image only behind the dark gradient overlay. Keep that overlay in code.
- Set `lang="en-GB"` or `lang="fr-FR"` on `<html>` per locale. Give the language switch an accessible name, such as "Language and currency".
- Respect `prefers-reduced-motion` for any transitions that are added.

---

## 12. Not designed yet

- French versions of screens 13–20 and of the tablet screens.
- Mobile versions of the new pages 13–16.
- Emails: confirmation and receipt.
- Dark mode on the remaining screens. The tokens are in place; see section 13. Only six screens have a dark preview so far.

---

## 13. Dark mode (planned)

### How it works in Figma
- The new collection **GoFleet Theme** has two modes, **Light** and **Dark**. Its tokens are semantic, such as `bg/page` and `text/primary`. In Light mode each one points to a primitive in **GoFleet Color**, so the light screens look the same as before.
- Every screen and component in the file is now bound to these theme tokens instead of the raw primitives.
- To see any frame in dark, select it and set **GoFleet Theme → Dark** in the Layer panel's variable mode menu.
- The page **🌙 Dark mode** has previews of Home, Fleet listing, Car detail, Stripe payment, Admin dashboard and Mobile home.

### Theme tokens

| Token | Light | Dark | Used for |
|---|---|---|---|
| `bg/page` | ivory #F7F4EE | #0F1115 | Page background |
| `bg/subtle` | sand #EEE8DD | #171A1F | Bands, image wells, inputs on cards |
| `bg/surface` | white #FFFFFF | #1C1F26 | Cards, panels, inputs |
| `bg/inverse` | ink #0F1115 | #07080A | Footer, dark hero bands, admin sidebar. These stay dark in both modes |
| `border/default` | line #E4DED3 | #2E323B | Card borders, dividers, table lines |
| `text/primary` | ink #0F1115 | #F2EEE6 | Headings and body text |
| `text/secondary` | muted #6B6F76 | #A3A7AE | Supporting text |
| `text/tertiary` | mutedLight #9A9EA5 | #7A7F87 | Captions and placeholders (decorative or large text only) |
| `action/primary` | ink #0F1115 | #F2EEE6 | Primary buttons, selected chips, active language pill |
| `action/onPrimary` | ivory #F7F4EE | #0F1115 | Text on primary buttons |
| `accent/soft` | goldSoft #F4EBDC | #2B2519 | Highlight cards and icon tiles |
| `status/success` · `successSoft` | #2F7A55 · #E3F1E9 | #5DBB8A · #16291F | Confirmed and available badges |
| `status/danger` · `dangerSoft` | #B4443A · #F7E4E1 | #E07A6F · #2E1A18 | Errors, maintenance, paused |
| `status/electric` · `electricSoft` | #3A6B8C · #E2EDF4 | #7FB0D1 · #16242E | Electric badges, out-for-delivery |
| `data/neutral` | ink #0F1115 | #D9D4CB | Chart marks such as "On rent" bars |

Gold (#B8925A) and goldLight stay the same in both modes. On the dark page, gold text reaches about 6.5:1, so gold works as a text colour in dark mode, unlike in light mode.

### Rules
- Elevation: shadows barely show on dark. Separate surfaces with the lighter `bg/surface` and a `border/default` line instead.
- Car imagery keeps its warm studio backdrop in both modes, so cars read like product photos. Real photos should be shot or cut out on a neutral backdrop.
- The hero photo and its dark gradient overlay don't change.
- The gold "Search cars" and "Continue to booking" buttons keep ink text in both modes.

### In code
- Expose the theme tokens as CSS custom properties on `:root`, then override them under `[data-theme="dark"]` and under `@media (prefers-color-scheme: dark)` when no theme is set.
- Default to the system setting. Add a Light / Dark / System toggle in the account menu and the footer next to the language switch, and remember the choice in `localStorage`.
- Set `color-scheme: light dark` so form controls and scrollbars match.
- Stripe Elements: pass `appearance: { theme: 'night' }` with GoFleet's variables in dark mode.
- Emails stay light-only.

