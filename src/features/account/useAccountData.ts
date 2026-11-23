import { fetchMyBookings, fetchProfile } from '@/lib/api/account';
import { useAsync } from '@/lib/useAsync';

export function useMyBookings(userId: string | null) {
  return useAsync(userId ? `my-bookings:${userId}` : null, fetchMyBookings);
}

export function useProfile(userId: string | null) {
  return useAsync(userId ? `profile:${userId}` : null, () => fetchProfile(userId!));
}
