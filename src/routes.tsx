import { createBrowserRouter, Navigate } from 'react-router';
import { LocaleLayout } from '@/components/LocaleLayout';
import { CarDetailPage } from '@/features/car/CarDetailPage';
import { NotFoundPage } from '@/features/errors/NotFoundPage';
import { FleetPage } from '@/features/fleet/FleetPage';
import { HomePage } from '@/features/home/HomePage';
import { detectLang } from '@/lib/locale';

/**
 * Customer routes live under /en/… and /fr/… (PROJECT.md §9).
 */
const admin = (load: () => Promise<{ default?: never } & Record<string, unknown>>, name: string) => async () => ({
  Component: (await load())[name] as React.ComponentType,
});

/** Shown while the first page's code loads (lazy routes), instead of nothing. */
const loading = <div className="min-h-dvh bg-page" aria-busy="true" />;

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to={`/${detectLang(typeof navigator === 'undefined' ? [] : navigator.languages)}`} replace />,
  },
  // Staff and admin area, English only (PROJECT.md §7). Loads on demand.
  {
    path: '/admin',
    hydrateFallbackElement: loading,
    lazy: admin(() => import('@/features/admin/AdminLayout'), 'AdminLayout'),
    children: [
      { index: true, lazy: admin(() => import('@/features/admin/DashboardPage'), 'DashboardPage') },
      { path: 'bookings', lazy: admin(() => import('@/features/admin/BookingsPage'), 'BookingsPage') },
      { path: 'bookings/:ref', lazy: admin(() => import('@/features/admin/BookingDetailPage'), 'BookingDetailPage') },
      { path: 'fleet', lazy: admin(() => import('@/features/admin/FleetPage'), 'FleetPage') },
      { path: 'availability', lazy: admin(() => import('@/features/admin/AvailabilityPage'), 'AvailabilityPage') },
      { path: 'settings', lazy: admin(() => import('@/features/admin/SettingsPage'), 'SettingsPage') },
      { path: '*', element: <NotFoundPage standalone /> },
    ],
  },
  {
    path: '/:lang',
    element: <LocaleLayout />,
    hydrateFallbackElement: loading,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'fleet', element: <FleetPage /> },
      { path: 'fleet/:slug', element: <CarDetailPage /> },
      // Booking routes load on demand, so browsing doesn't download Stripe.
      {
        path: 'book/:slug',
        lazy: async () => ({ Component: (await import('@/features/booking/BookingLayout')).BookingLayout }),
        children: [
          { index: true, element: <Navigate to="dates" replace /> },
          { path: 'dates', lazy: async () => ({ Component: (await import('@/features/booking/DatesStep')).DatesStep }) },
          { path: 'extras', lazy: async () => ({ Component: (await import('@/features/booking/ExtrasStep')).ExtrasStep }) },
          { path: 'driver', lazy: async () => ({ Component: (await import('@/features/booking/DriverStep')).DriverStep }) },
          {
            path: 'checkout',
            lazy: async () => ({ Component: (await import('@/features/booking/CheckoutStep')).CheckoutStep }),
          },
        ],
      },
      {
        path: 'account',
        children: [
          { index: true, element: <Navigate to="bookings" replace /> },
          { path: 'signin', lazy: async () => ({ Component: (await import('@/features/account/SignInPage')).SignInPage }) },
          { path: 'signup', lazy: async () => ({ Component: (await import('@/features/account/SignUpPage')).SignUpPage }) },
          { path: 'reset', lazy: async () => ({ Component: (await import('@/features/account/ResetPasswordPage')).ResetPasswordPage }) },
          {
            path: 'update-password',
            lazy: async () => ({ Component: (await import('@/features/account/UpdatePasswordPage')).UpdatePasswordPage }),
          },
          { path: 'bookings', lazy: async () => ({ Component: (await import('@/features/account/MyBookingsPage')).MyBookingsPage }) },
        ],
      },
      {
        path: 'booking/:ref',
        lazy: async () => ({ Component: (await import('@/features/booking/ConfirmationPage')).ConfirmationPage }),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
