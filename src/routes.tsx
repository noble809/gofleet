import { createBrowserRouter, Navigate } from 'react-router';
import { LocaleLayout } from '@/components/LocaleLayout';
import { CarDetailPage } from '@/features/car/CarDetailPage';
import { NotFoundPage } from '@/features/errors/NotFoundPage';
import { FleetPage } from '@/features/fleet/FleetPage';
import { HomePage } from '@/features/home/HomePage';
import { detectLang } from '@/lib/locale';

/**
 * Customer routes live under /en/… and /fr/… (PROJECT.md §9).
 * Next: /:lang/book/:car/{dates,extras,driver,checkout}, /:lang/booking/:ref,
 * /:lang/account/*, and the English-only /admin/*.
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
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
