import 'leaflet/dist/leaflet.css';
import './branchMap.css';
import L from 'leaflet';
import { ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Circle, MapContainer, Marker, Popup, TileLayer, ZoomControl } from 'react-leaflet';
import { Link } from 'react-router';
import { useLang } from '@/i18n/useLang';
import { deliveryAreaBounds, MAP_MAX_ZOOM, MAP_TILE_URL, type MapFocus } from '@/lib/map';
import { useMediaQuery } from '@/lib/useMediaQuery';
import type { Branch } from '@/types/domain';

export interface BranchMapProps {
  branches: Branch[];
  /** Cars per branch id; missing while the fleet is still loading. */
  carCounts?: ReadonlyMap<string, number>;
  /** Set by a branch card's "Show on map". */
  focus: MapFocus | null;
}

/** 44×44 hit area (DESIGN.md §11) around a small gold dot; styled in branchMap.css. */
const PIN = L.divIcon({
  className: 'gf-pin',
  html: '<span class="gf-pin__dot"></span>',
  iconSize: [44, 44],
  iconAnchor: [22, 22],
  popupAnchor: [0, -12],
});

const FIT_PADDING: L.PointExpression = [24, 24];

/**
 * Interactive map of one market's branches with their delivery areas. Lazy-loaded by
 * LazyBranchMap so Leaflet stays out of the main bundle. Everything here is also in the
 * branch cards next to it, so the map is an extra, not the only way to get the information.
 */
export function BranchMap({ branches, carCounts, focus }: BranchMapProps) {
  const { t } = useTranslation('home');
  const lang = useLang();
  const coarsePointer = useMediaQuery('(pointer: coarse)');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [map, setMap] = useState<L.Map | null>(null);
  const markers = useRef(new Map<string, L.Marker>());

  // Leaflet hard-codes "Close popup" in English.
  useEffect(() => {
    if (!map) return;
    const label = t('locations.closePopup');
    const onOpen = (e: L.PopupEvent) =>
      e.popup.getElement()?.querySelector('.leaflet-popup-close-button')?.setAttribute('aria-label', label);
    map.on('popupopen', onOpen);
    return () => {
      map.off('popupopen', onOpen);
    };
  }, [map, t]);

  // "Show on map": frame the branch's delivery area, then open its popup once the map has settled.
  useEffect(() => {
    if (!map || !focus) return;
    const branch = branches.find((b) => b.id === focus.branchId);
    const marker = markers.current.get(focus.branchId);
    const area = branch && deliveryAreaBounds([branch]);
    if (!marker || !area) return;
    const open = () => marker.openPopup();
    map.once('moveend', open);
    if (reducedMotion) map.fitBounds(area, { padding: FIT_PADDING, animate: false });
    else map.flyToBounds(area, { padding: FIT_PADDING, duration: 0.8 });
    return () => {
      map.off('moveend', open);
    };
  }, [map, focus, branches, reducedMotion]);

  const bounds = deliveryAreaBounds(branches);
  if (!bounds) return null;

  return (
    <MapContainer
      ref={setMap}
      bounds={bounds}
      boundsOptions={{ padding: FIT_PADDING }}
      className="gf-map size-full"
      zoomControl={false}
      // Don't hijack page scrolling: no wheel zoom, and on touch screens one finger scrolls
      // the page while two fingers move and zoom the map.
      scrollWheelZoom={false}
      dragging={!coarsePointer}
    >
      <TileLayer url={MAP_TILE_URL} attribution={t('locations.mapAttribution')} maxZoom={MAP_MAX_ZOOM} />
      {/* Bottom left: popups open upwards from a pin, so they never slide under the buttons. */}
      <ZoomControl position="bottomleft" zoomInTitle={t('locations.zoomIn')} zoomOutTitle={t('locations.zoomOut')} />

      {branches.map((branch) => (
        <Circle
          key={`area-${branch.id}`}
          center={[branch.latitude, branch.longitude]}
          radius={branch.deliveryRadiusKm * 1000}
          pathOptions={{ className: 'gf-delivery-area', interactive: false }}
        />
      ))}

      {branches.map((branch) => {
        const count = carCounts?.get(branch.id);
        return (
          <Marker
            key={branch.id}
            position={[branch.latitude, branch.longitude]}
            icon={PIN}
            title={branch.name}
            ref={(marker) => {
              if (!marker) return;
              markers.current.set(branch.id, marker);
              return () => {
                markers.current.delete(branch.id);
              };
            }}
          >
            <Popup>
              <div className="flex flex-col gap-1">
                <p className="text-title text-fg">{branch.name}</p>
                <p className="text-body-s text-fg-secondary">
                  {branch.addressLine}, {branch.postcode} {branch.city}
                </p>
                <p className="text-body-s text-fg-secondary">
                  {t('locations.deliveryWithin', { km: branch.deliveryRadiusKm })}
                </p>
                {count !== undefined && (
                  <Link
                    to={`/${lang}/fleet?branch=${branch.slug}`}
                    className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-body-s-medium hover:underline"
                  >
                    {t('locations.carsAt', { count })}
                    <ArrowRight aria-hidden className="size-4" strokeWidth={1.75} />
                  </Link>
                )}
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
