/**
 * Drop-in images (DESIGN.md §8). Vite picks up whichever files exist at build time:
 *   src/assets/cars/<car slug>.jpg             → the car's main (exterior) photo, e.g. range-rover-sport-london.jpg
 *   src/assets/cars/<car slug>/<view>.jpg      → more views for the car page gallery:
 *                                                exterior, interior, boot, dashboard
 *   src/assets/hero.jpg                        → home hero + sign-in panel
 *   src/assets/categories/<category>.jpg       → home category tiles: suv, luxury, electric, van
 *   src/assets/delivery.jpg                    → home "Delivery" section
 *   src/assets/not-found.jpg                   → 404 page
 * .jpg, .jpeg, .png, .webp or .avif. No file = the placeholder art stays.
 */

/** Gallery views, in display order. The first one available is the photo on cards. */
export const PHOTO_VIEWS = ['exterior', 'interior', 'boot', 'dashboard'] as const;
export type PhotoView = (typeof PHOTO_VIEWS)[number];

const mainFiles = import.meta.glob<string>('/src/assets/cars/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}', {
  eager: true,
  import: 'default',
});
const viewFiles = import.meta.glob<string>('/src/assets/cars/*/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}', {
  eager: true,
  import: 'default',
});
const heroFiles = import.meta.glob<string>('/src/assets/hero.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}', {
  eager: true,
  import: 'default',
});

const categoryFiles = import.meta.glob<string>('/src/assets/categories/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}', {
  eager: true,
  import: 'default',
});
const deliveryFiles = import.meta.glob<string>('/src/assets/delivery.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}', {
  eager: true,
  import: 'default',
});
const notFoundFiles = import.meta.glob<string>('/src/assets/not-found.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}', {
  eager: true,
  import: 'default',
});

export interface CarImageIndex {
  /** Each car's photos, in PHOTO_VIEWS order. */
  photosBySlug: Map<string, string[]>;
  /** Which view a dropped-in photo shows, by URL. */
  viewByUrl: Map<string, PhotoView>;
  /** Files in a car folder whose name isn't a known view (likely a typo). */
  ignored: string[];
}

function baseName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.'));
}

function isView(name: string): name is PhotoView {
  return (PHOTO_VIEWS as readonly string[]).includes(name);
}

/**
 * Groups the globbed files by car. A flat `<slug>.jpg` is the exterior; inside a
 * `<slug>/` folder, the file name picks the view. The flat file wins over `<slug>/exterior.jpg`.
 */
export function indexCarImages(main: Record<string, string>, views: Record<string, string>): CarImageIndex {
  const bySlug = new Map<string, Partial<Record<PhotoView, string>>>();
  const ignored: string[] = [];
  const slot = (slug: string) => {
    let entry = bySlug.get(slug);
    if (!entry) bySlug.set(slug, (entry = {}));
    return entry;
  };

  for (const [path, url] of Object.entries(views)) {
    const view = baseName(path).toLowerCase();
    const folder = path.slice(0, path.lastIndexOf('/'));
    const slug = folder.slice(folder.lastIndexOf('/') + 1);
    if (isView(view)) slot(slug)[view] = url;
    else ignored.push(path);
  }
  for (const [path, url] of Object.entries(main)) slot(baseName(path)).exterior = url;

  const photosBySlug = new Map<string, string[]>();
  const viewByUrl = new Map<string, PhotoView>();
  for (const [slug, entry] of bySlug) {
    const photos: string[] = [];
    for (const view of PHOTO_VIEWS) {
      const url = entry[view];
      if (!url) continue;
      photos.push(url);
      viewByUrl.set(url, view);
    }
    photosBySlug.set(slug, photos);
  }
  return { photosBySlug, viewByUrl, ignored };
}

const index = indexCarImages(mainFiles, viewFiles);

if (import.meta.env.DEV && index.ignored.length > 0) {
  console.warn(
    `[images] Ignored ${index.ignored.join(', ')}: name car photos ${PHOTO_VIEWS.join(', ')} (see src/assets/cars/README.md).`,
  );
}

/** A car's photos: the stored ones, else the files dropped into src/assets/cars/, else none (placeholder art). */
export function carPhotos(slug: string, stored: readonly string[] = []): string[] {
  if (stored.length > 0) return [...stored];
  return [...(index.photosBySlug.get(slug) ?? [])];
}

/** The view a photo shows, when it's a dropped-in file. Stored photos have no known view. */
export function photoView(url: string): PhotoView | undefined {
  return index.viewByUrl.get(url);
}

/** The hero photo, if one has been dropped in. */
export const heroPhoto: string | undefined = Object.values(heroFiles)[0];

const categoryPhotos = new Map(
  Object.entries(categoryFiles).map(([path, url]) => [baseName(path).toLowerCase(), url] as const),
);

/** The home category tile photo (src/assets/categories/<category>.jpg), if one has been dropped in. */
export function categoryPhoto(category: string): string | undefined {
  return categoryPhotos.get(category);
}

/** The home Delivery section photo, if one has been dropped in. */
export const deliveryPhoto: string | undefined = Object.values(deliveryFiles)[0];

/** The 404 page photo, if one has been dropped in. */
export const notFoundPhoto: string | undefined = Object.values(notFoundFiles)[0];
