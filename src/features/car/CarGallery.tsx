import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CarVisual } from '@/components/CarVisual';
import { photoView } from '@/lib/images';
import type { CarCategory } from '@/types/domain';

/** Placeholder strip shown until a car has photos (DESIGN.md §8). */
const PLACEHOLDER_VIEWS = ['exterior', 'interior', 'boot', 'dashboard', 'view360'] as const;

interface CarGalleryProps {
  name: string;
  category: CarCategory;
  photos: readonly string[];
}

/**
 * Car page gallery: the selected photo large, one thumbnail button per photo below.
 * Dropped-in photos are labelled by view (lib/images.ts); stored ones as "Photo n".
 * Render with `key={car.id}` so the selection resets when the car changes.
 */
export function CarGallery({ name, category, photos }: CarGalleryProps) {
  const { t } = useTranslation('car');
  const [selected, setSelected] = useState(0);

  if (photos.length === 0) {
    return (
      <section aria-label={t('gallery.label')} className="flex flex-col gap-3">
        <CarVisual body={category} rounded="lg" alt={t('placeholderArt', { ns: 'common', name })} />
        <ul className="grid grid-cols-5 gap-2 sm:gap-3">
          {PLACEHOLDER_VIEWS.map((view) => (
            <li key={view} className="flex flex-col gap-1.5">
              <CarVisual body={category} rounded="md" className="opacity-70" />
              <span className="text-center text-caption break-words text-fg-secondary">{t(`gallery.${view}`)}</span>
            </li>
          ))}
        </ul>
        <p className="text-caption text-fg-tertiary">{t('gallery.comingSoon')}</p>
      </section>
    );
  }

  const label = (src: string, i: number) => {
    const view = photoView(src);
    return view ? t(`gallery.${view}`) : t('gallery.photo', { n: i + 1 });
  };
  const current = Math.min(selected, photos.length - 1);
  const currentSrc = photos[current] ?? '';

  return (
    <section aria-label={t('gallery.label')} className="flex flex-col gap-3">
      <CarVisual
        body={category}
        photo={currentSrc}
        rounded="lg"
        alt={photos.length > 1 ? t('gallery.alt', { name, view: label(currentSrc, current) }) : name}
      />
      {photos.length > 1 && (
        <ul aria-label={t('gallery.choose')} className="grid grid-cols-4 gap-2 sm:gap-3">
          {photos.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                aria-pressed={i === current}
                onClick={() => setSelected(i)}
                className="group flex w-full flex-col gap-1.5 rounded-md"
              >
                <CarVisual
                  body={category}
                  photo={src}
                  rounded="md"
                  className={`transition ${
                    i === current ? 'ring-2 ring-accent' : 'opacity-70 group-hover:opacity-100'
                  }`}
                />
                <span
                  className={`text-center text-caption break-words ${i === current ? 'font-semibold text-fg' : 'text-fg-secondary'}`}
                >
                  {label(src, i)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
