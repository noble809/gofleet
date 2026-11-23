/**
 * Catalogue reads: branches, car listings, availability, extras.
 * Feature hooks call these; components never talk to Supabase directly.
 * Without a Supabase project, the same functions answer from the demo fleet.
 */
import type { Branch, CarListing, Country, Currency, Extra } from '@/types/domain';
import { supabase } from '../supabase';
import { demoAvailableListings, demoBranchesFor, demoExtrasFor, demoListingBySlug } from './demo';
import { mapBranch, mapExtra, mapListing, type BranchRow, type ExtraRow, type ListingRow } from './mappers';

export interface ListingQuery {
  country: Country;
  /** Both or neither: with dates, only cars free for the whole period are returned. */
  from?: Date;
  to?: Date;
  branchId?: string;
}

export async function fetchBranches(country: Country): Promise<Branch[]> {
  if (!supabase) return demoBranchesFor(country);
  const { data, error } = await supabase
    .from('branches')
    .select('*')
    .eq('country', country)
    .eq('is_active', true)
    .order('name');
  if (error) throw error;
  return (data as BranchRow[]).map(mapBranch);
}

export async function fetchListings(query: ListingQuery): Promise<CarListing[]> {
  if (!supabase) return demoAvailableListings(query);

  if (query.from && query.to) {
    // Availability is decided by the database (bookings + maintenance), not here.
    const { data, error } = await supabase.rpc('search_available_cars', {
      p_country: query.country,
      p_from: query.from.toISOString(),
      p_to: query.to.toISOString(),
      p_branch_id: query.branchId ?? null,
    });
    if (error) throw error;
    return (data as ListingRow[]).map(mapListing);
  }

  let request = supabase
    .from('car_listings')
    .select('*')
    .eq('country', query.country)
    .eq('is_active', true);
  if (query.branchId) request = request.eq('branch_id', query.branchId);
  const { data, error } = await request.order('daily_price');
  if (error) throw error;
  return (data as ListingRow[]).map(mapListing);
}

export async function fetchListingBySlug(slug: string): Promise<CarListing | null> {
  if (!supabase) return demoListingBySlug(slug);
  const { data, error } = await supabase
    .from('car_listings')
    .select('*')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw error;
  return data ? mapListing(data as ListingRow) : null;
}

export async function checkAvailability(carId: string, from: Date, to: Date): Promise<boolean> {
  if (!supabase) return true; // Demo fleet has no bookings.
  const { data, error } = await supabase.rpc('is_car_available', {
    p_car_id: carId,
    p_from: from.toISOString(),
    p_to: to.toISOString(),
  });
  if (error) throw error;
  return data === true;
}

export async function fetchExtras(currency: Currency): Promise<Extra[]> {
  if (!supabase) return demoExtrasFor(currency);
  const { data, error } = await supabase
    .from('extras')
    .select('*')
    .eq('currency', currency)
    .eq('is_active', true)
    .order('sort_order');
  if (error) throw error;
  return (data as ExtraRow[]).map(mapExtra);
}
