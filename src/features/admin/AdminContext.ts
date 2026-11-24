import { createContext, useContext } from 'react';
import type { Role } from '@/types/admin';

export interface AdminContextValue {
  role: Exclude<Role, 'customer'>;
  demo: boolean;
}

export const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdmin(): AdminContextValue & { isAdmin: boolean } {
  const value = useContext(AdminContext);
  if (!value) throw new Error('useAdmin must be used inside the admin layout');
  return { ...value, isAdmin: value.role === 'admin' };
}
