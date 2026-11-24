import { useEffect, useRef, useState, type ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import type { BranchMapProps } from './BranchMap';

interface LazyBranchMapProps extends BranchMapProps {
  className?: string;
}

type Loaded =
  | { status: 'idle' | 'loading' }
  | { status: 'ready'; Map: ComponentType<BranchMapProps> }
  | { status: 'failed' };

/**
 * Loads Leaflet and the map only when the Locations section comes near the screen, so the
 * home page doesn't pay for it up front and tiles aren't fetched for visitors who never
 * scroll down. If the chunk fails (offline, or a deploy replaced it) the cards still say it all.
 */
export function LazyBranchMap({ className = '', ...mapProps }: LazyBranchMapProps) {
  const { t } = useTranslation('home');
  const box = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<Loaded>({ status: 'idle' });

  useEffect(() => {
    if (loaded.status !== 'idle') return;
    const load = () => {
      setLoaded({ status: 'loading' });
      import('./BranchMap').then(
        (m) => setLoaded({ status: 'ready', Map: m.BranchMap }),
        () => setLoaded({ status: 'failed' }),
      );
    };
    const el = box.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      load();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          load();
        }
      },
      { rootMargin: '400px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loaded.status]);

  // "Show on map" from a card below the map (one column on mobile): bring the map into view.
  const { focus } = mapProps;
  useEffect(() => {
    const el = box.current;
    if (!focus || !el) return;
    const { top, bottom, height } = el.getBoundingClientRect();
    const visible = Math.min(bottom, window.innerHeight) - Math.max(top, 0);
    if (visible >= height / 2) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [focus]);

  return (
    <figure aria-label={t('locations.mapLabel')} className={`flex flex-col gap-3 ${className}`}>
      <div
        ref={box}
        // isolate: keeps Leaflet's z-indexed panes and controls under the nav bar and menus.
        className="relative isolate aspect-[4/3] scroll-mt-6 overflow-hidden rounded-card border border-divider bg-subtle sm:aspect-[16/9] lg:aspect-auto lg:min-h-96 lg:flex-1"
      >
        {loaded.status === 'ready' && <loaded.Map {...mapProps} />}
        {loaded.status === 'failed' && (
          <p className="flex size-full items-center justify-center p-6 text-center text-body-s text-fg-secondary">
            {t('locations.mapUnavailable')}
          </p>
        )}
      </div>
      <figcaption className="flex items-center gap-2 text-caption text-fg-secondary">
        <span aria-hidden className="size-3 shrink-0 rounded-pill border border-dashed border-accent bg-accent-soft" />
        {t('locations.mapLegend')}
      </figcaption>
    </figure>
  );
}
