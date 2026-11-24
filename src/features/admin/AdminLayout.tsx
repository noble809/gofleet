import { Info, Menu, X } from 'lucide-react';
import { useLayoutEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import { AdminSidebar } from '@/components/AdminSidebar';
import { ButtonLink } from '@/components/ButtonLink';
import { Logo } from '@/components/Logo';
import i18n from '@/i18n';
import { signOut } from '@/lib/api/account';
import { adminApi } from '@/lib/api/admin';
import { useAuth } from '@/lib/auth';
import { AdminContext } from './AdminContext';
import { useRole } from './useAdminData';

/**
 * /admin/* — English only (PROJECT.md §7). Staff and admins only: the role comes
 * from profiles.role and RLS enforces it in the database; this guard is just the UI.
 * In demo mode (no Supabase) the area opens as a demo admin on sample data.
 */
export function AdminLayout() {
  const { t } = useTranslation('admin');
  const auth = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuAt, setMenuAt] = useState(pathname);
  const demo = adminApi.demo;
  const role = useRole(demo ? 'demo' : auth.status === 'signedIn' ? auth.user.id : null);

  // Close the mobile menu after navigating.
  if (menuOpen && menuAt !== pathname) {
    setMenuOpen(false);
    setMenuAt(pathname);
  }

  useLayoutEffect(() => {
    if (i18n.language !== 'en') void i18n.changeLanguage('en');
    document.documentElement.lang = 'en-GB';
  }, []);

  if (!demo && auth.status === 'loading') return <div className="min-h-dvh animate-pulse bg-page" aria-busy="true" />;
  if (!demo && auth.status !== 'signedIn') return <Navigate to={`/en/account/signin?next=${encodeURIComponent(pathname)}`} replace />;
  if (role.status === 'loading') return <div className="min-h-dvh animate-pulse bg-page" aria-busy="true" />;

  const value = role.status === 'success' ? role.data : 'customer';
  if (value === 'customer') {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-page p-8 text-center">
        <Logo />
        <h1 className="text-heading-l text-fg">{t('access.title')}</h1>
        <p className="max-w-md text-body-l text-fg-secondary">{t('access.body')}</p>
        <ButtonLink to="/en" variant="primary">
          {t('access.home')}
        </ButtonLink>
      </main>
    );
  }

  const userLabel = demo ? t('user.demo') : (auth.user?.email ?? '');
  const onSignOut = demo
    ? undefined
    : async () => {
        await signOut();
        navigate('/en');
      };

  return (
    <AdminContext value={{ role: value, demo }}>
      <div className="flex min-h-dvh bg-page">
        <div className="sticky top-0 hidden h-dvh shrink-0 lg:block">
          <AdminSidebar role={value} userLabel={userLabel} onSignOut={onSignOut} />
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between bg-inverse px-5 py-3 lg:hidden">
            <Logo theme="dark" />
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="admin-mobile-nav"
              aria-label={t('nav.menu')}
              onClick={() => {
                setMenuOpen((v) => !v);
                setMenuAt(pathname);
              }}
              className="flex size-11 items-center justify-center rounded-control text-fg-inverse"
            >
              {menuOpen ? <X aria-hidden /> : <Menu aria-hidden />}
            </button>
          </header>
          <div id="admin-mobile-nav" hidden={!menuOpen} className="lg:hidden">
            <AdminSidebar role={value} userLabel={userLabel} onSignOut={onSignOut} />
          </div>

          {demo && (
            <p className="flex items-center gap-2 bg-accent-soft px-6 py-2.5 text-caption text-fg">
              <Info aria-hidden className="size-3.5 shrink-0 text-fg-accent" strokeWidth={2} />
              {t('demo')}
            </p>
          )}
          <main id="main" className="@container flex-1 p-5 sm:p-8">
            <Outlet />
          </main>
        </div>
      </div>
      <ScrollRestoration />
    </AdminContext>
  );
}
