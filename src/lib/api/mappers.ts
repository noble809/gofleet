/**
 * Database rows (snake_case, as PostgREST returns them) → domain types.
 * Replace the Row interfaces with generated Supabase types once available.
 */
import type {
  Branch,
  CarCategory,
  CarListing,
  Country,
  Currency,
  Extra,
  ExtraKind,
  ExtraPricing,
  Fuel,
  Transmission,
} from '@/types/domain';
import { carPhotos } from '../images';

export interface BranchRow {
  id: string;
  code: string;
  slug: string;
  name: string;
  country: Country;
  currency: Currency;
  timezone: string;
  address_line: string;
  city: string;
  postcode: string;
  latitude: number;
  longitude: number;
  delivery_radius_km: number;
  delivery_fee: number;
  opens_at: string; // "07:00:00"
  closes_at: string;
}

export interface ListingRow {
  id: string;
  slug: string;
  branch_id: string;
  make: string;
  model: string;
  year: number;
  category: CarCategory;
  seats: number;
  doors: number;
  luggage: number;
  transmission: Transmission;
  fuel: Fuel;
  range_km: number | null;
  photos: string[];
  description_en: string;
  description_fr: string;
  daily_price: number;
  currency: Currency;
  branch_code: string;
  branch_slug: string;
  branch_name: string;
  branch_city: string;
  country: Country;
  timezone: string;
}

export interface ExtraRow {
  id: string;
  code: string;
  kind: ExtraKind;
  currency: Currency;
  price: number;
  pricing: ExtraPricing;
  name_en: string;
  name_fr: string;
  description_en: string;
  description_fr: string;
  excess: number | null;
  max_quantity: number;
  is_recommended: boolean;
  sort_order: number;
}

const hhmm = (time: string) => time.slice(0, 5);

export function mapBranch(row: BranchRow): Branch {
  return {
    id: row.id,
    code: row.code,
    slug: row.slug,
    name: row.name,
    country: row.country,
    currency: row.currency,
    timezone: row.timezone,
    addressLine: row.address_line,
    city: row.city,
    postcode: row.postcode,
    latitude: row.latitude,
    longitude: row.longitude,
    deliveryRadiusKm: row.delivery_radius_km,
    deliveryFee: row.delivery_fee,
    opensAt: hhmm(row.opens_at),
    closesAt: hhmm(row.closes_at),
  };
}

export function mapListing(row: ListingRow): CarListing {
  return {
    id: row.id,
    slug: row.slug,
    branchId: row.branch_id,
    make: row.make,
    model: row.model,
    year: row.year,
    category: row.category,
    seats: row.seats,
    doors: row.doors,
    luggage: row.luggage,
    transmission: row.transmission,
    fuel: row.fuel,
    rangeKm: row.range_km,
    dailyPrice: row.daily_price,
    currency: row.currency,
    photos: carPhotos(row.slug, row.photos),
    descriptionEn: row.description_en,
    descriptionFr: row.description_fr,
    branch: {
      id: row.branch_id,
      code: row.branch_code,
      slug: row.branch_slug,
      name: row.branch_name,
      city: row.branch_city,
      country: row.country,
      timezone: row.timezone,
    },
  };
}

export function mapExtra(row: ExtraRow): Extra {
  return {
    id: row.id,
    code: row.code,
    kind: row.kind,
    currency: row.currency,
    price: row.price,
    pricing: row.pricing,
    nameEn: row.name_en,
    nameFr: row.name_fr,
    descriptionEn: row.description_en,
    descriptionFr: row.description_fr,
    excess: row.excess,
    maxQuantity: row.max_quantity,
    isRecommended: row.is_recommended,
    sortOrder: row.sort_order,
  };
}
