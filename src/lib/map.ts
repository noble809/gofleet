/**
 * Branch map helpers (home page Locations section, DESIGN.md screen 13).
 * Kept free of Leaflet so the main bundle doesn't pull it in; the map itself is lazy-loaded.
 */
import type { Branch } from '@/types/domain';

/** [[south, west], [north, east]] — the shape Leaflet accepts as LatLngBoundsLiteral. */
export type BoundsLiteral = [[number, number], [number, number]];

/** A request from a branch card to centre the map on that branch. `seq` lets the same branch be shown twice. */
export interface MapFocus {
  branchId: string;
  seq: number;
}

/**
 * Basemap: OpenStreetMap's standard tiles. No API key; the OSM Tile Usage Policy allows
 * light use like this demo as long as the attribution stays visible. A real launch should
 * move to a commercial provider (most need a key). The muted / dark look comes from the
 * `--map-tiles-filter` theme token, so one tile set serves both modes.
 */
export const MAP_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const MAP_MAX_ZOOM = 19;

const KM_PER_DEGREE_LAT = 111.32;

type Located = Pick<Branch, 'latitude' | 'longitude' | 'deliveryRadiusKm'>;

/**
 * The smallest box that holds every branch's delivery circle, so no circle is cut off at
 * the map's edge. Null when there are no branches.
 */
export function deliveryAreaBounds(branches: readonly Located[]): BoundsLiteral | null {
  if (branches.length === 0) return null;
  let south = 90;
  let north = -90;
  let west = 180;
  let east = -180;
  for (const { latitude, longitude, deliveryRadiusKm } of branches) {
    const dLat = deliveryRadiusKm / KM_PER_DEGREE_LAT;
    const dLng = deliveryRadiusKm / (KM_PER_DEGREE_LAT * Math.cos((latitude * Math.PI) / 180));
    south = Math.min(south, latitude - dLat);
    north = Math.max(north, latitude + dLat);
    west = Math.min(west, longitude - dLng);
    east = Math.max(east, longitude + dLng);
  }
  return [
    [south, west],
    [north, east],
  ];
}
