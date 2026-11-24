import { CalendarRange, Car, ClipboardList, ExternalLink, LayoutDashboard, LogOut, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router';
import type { Role } from '@/types/admin';
import { Logo } from './Logo';
import { ThemeSwitch } from './ThemeSwitch';

interface AdminSidebarProps {
  role: Exclude<Role, 'customer'>;
  userLabel: string;
  onSignOut?: () => void;
}

// TODO(design screens 18–19): Customers and Branches once they're in scope.
const ADMIN_LINKS = [
  { to: '/admin', end: true, key: 'dashboard', Icon: LayoutDashboard },
  { to: '/admin/bookings', end: false, key: 'bookings', Icon: ClipboardList },
  { to: '/admin/fleet', end: false, key: 'fleet', Icon: Car },
  { to: '/admin/availability', end: false, key: 'availability', Icon: CalendarRange },
  { to: '/admin/settings', end: false, key: 'settings', Icon: Settings },
] as const;

/** Admin sidebar — ink, 256px: logo + "Staff" tag, sections, signed-in user at the bottom. */
export function AdminSidebar({ role, userLabel, onSignOut }: AdminSidebarProps) {
  const { t } = useTranslation('admin');
  return (
    <aside className="flex h-full w-64 flex-col gap-8 bg-inverse p-6 text-fg-inverse">
      <div className="flex items-center gap-3">
        <Link to="/admin" className="rounded-sm">
          <Logo theme="dark" />
        </Link>
        <span className="rounded-sm bg-inverse-raised px-2 py-0.5 text-caption font-semibold text-fg-inverse-accent">{t('staffTag')}</span>
      </div>

      <nav aria-label={t('nav.label')} className="flex-1">
        <ul className="flex flex-col gap-1">
          {ADMIN_LINKS.map(({ to, end, key, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-control px-3 text-body-s-medium transition-colors ${
                    isActive ? 'bg-inverse-raised text-fg-inverse' : 'text-fg-inverse-secondary hover:bg-inverse-subtle hover:text-fg-inverse'
                  }`
                }
              >
                <Icon aria-hidden className="size-4.5" strokeWidth={1.75} />
                {t(`nav.${key}`)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex flex-col gap-4 border-t border-divider-inverse pt-6">
        <Link to="/en" className="flex min-h-11 items-center gap-2 rounded-sm text-body-s text-fg-inverse-secondary hover:text-fg-inverse">
          <ExternalLink aria-hidden className="size-4" strokeWidth={1.75} />
          {t('nav.site')}
        </Link>
        <ThemeSwitch compact className="self-start" />
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-body-s-medium text-fg-inverse">{userLabel}</p>
            <p className="text-caption text-fg-inverse-secondary">{t(`user.role.${role}`)}</p>
          </div>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              aria-label={t('user.signOut')}
              className="flex size-11 shrink-0 items-center justify-center rounded-control text-fg-inverse-secondary hover:bg-inverse-subtle hover:text-fg-inverse"
            >
              <LogOut aria-hidden className="size-4.5" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
