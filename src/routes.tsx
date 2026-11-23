import { createBrowserRouter, Navigate } from 'react-router';
import { LocaleLayout } from '@/components/LocaleLayout';
import { CarDetailPage } from '@/features/car/CarDetailPage';
import { NotFoundPage } from '@/features/errors/NotFoundPage';
import { FleetPage } from '@/features/fleet/FleetPage';
import { HomePage } from '@/features/home/HomePage';
import { detectLang } from '@/lib/locale';

/**
 * Customer routes live under /en/… and /fr/… (PROJECT.md §9).
 * Next: the English-only /admin/*.
 */
export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to={`/${detectLang(typeof navigator === 'undefined' ? [] : navigator.languages)}`} replace />,
  },
  {
    path: '/:lang',
    element: <LocaleLayout />,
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
