# Car photos

## Main photo (exterior)

Drop one photo per car in this folder, named after the car. It shows on the cards, the car
page, the booking summary and the admin fleet list. No file = placeholder art.

```
range-rover-sport-london.jpg     range-rover-sport-paris.jpg
mercedes-s-class-london.jpg      bmw-7-series-paris.jpg
tesla-model-y-london.jpg         polestar-3-paris.jpg
bmw-x5-heathrow.jpg              audi-q7-paris-cdg.jpg
mercedes-v-class-heathrow.jpg    mercedes-v-class-paris-cdg.jpg
porsche-taycan-manchester.jpg    porsche-cayenne-lyon.jpg
volvo-xc90-manchester.jpg        bmw-ix-lyon.jpg
                                 mercedes-s-class-nice.jpg
```

Best results: side or three-quarter view, light backdrop, landscape 16:9, at least 1440 px
wide (DESIGN.md §8).

## More views (car page gallery)

Make a folder with the same name as the car and put the other views in it, named in English:

```
range-rover-sport-london.jpg          ← main photo (stays where it is)
range-rover-sport-london/
  interior.jpg
  boot.jpg
  dashboard.jpg
```

- Names: `interior`, `boot`, `dashboard` (and `exterior`, if you'd rather keep the main photo
  in the folder too; the file outside the folder wins if both exist). Upper or lower case.
- Add only the ones you have. The gallery shows a thumbnail for each photo that exists, in the
  order exterior → interior → boot → dashboard, and you click one to show it large.
- Any other name (e.g. `interieur.jpg`, `coffre.jpg`) is ignored, with a warning in the
  browser console while `npm run dev` is running.
- Keep the main photo: the cards use the first photo, so without it they'd show the interior.
- There's no 360° view. That needs a spin viewer, which isn't part of v1.

`.jpg`, `.jpeg`, `.png`, `.webp` or `.avif` all work. Restart `npm run dev` if a new folder
doesn't show up.

**Hero image:** put it one folder up as `src/assets/hero.jpg`. It shows on the home page and
the sign-in page.

Use images you're allowed to use (your own, licensed, or free-to-use like Unsplash), since
GoFleet is fictional (PROJECT.md open question #11).

## Other site photos

Same rule: drop the file in, no file = placeholder art.

```
src/assets/categories/suv.jpg        ← home "Browse by category" tiles
src/assets/categories/luxury.jpg
src/assets/categories/electric.jpg
src/assets/categories/van.jpg
src/assets/delivery.jpg              ← home "Delivery" section (dark band)
src/assets/not-found.jpg             ← 404 page
```

Category tiles and the delivery photo are shown 16:9. "My bookings" reuses each car's main photo.
