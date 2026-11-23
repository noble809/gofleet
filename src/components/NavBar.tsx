import { Menu, X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router';
import { useLang } from '@/i18n/useLang';
import { ButtonLink } from './ButtonLink';
import { LanguageSwitch } from './LanguageSwitch';
import { Logo } from './Logo';

interface NavBarProps {
  /** Light = ivory with a bottom border. Dark = transparent over the hero image. */
  theme?: 'light' | 'dark';
}

// TODO: add "Business" and "Sign in" once those pages exist (PROJECT.md §9).
export function NavBar({ theme = 'light' }: NavBarProps) {
  const { t } = useTranslation();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const dark = theme === 'dark';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const links = [
    { to: `/${lang}/fleet`, label: t('nav.fleet') },
    { to: `/${lang}#locations`, label: t('nav.locations') },
    { to: `/${lang}#delivery`, label: t('nav.delivery') },
  ];

  const linkClass = dark
    ? 'text-fg-inverse/90 hover:text-fg-inverse'
    : 'text-fg-secondary hover:text-fg aria-[current=page]:text-fg';

  return (
    <header className={dark ? 'absolute inset-x-0 top-0 z-30' : 'relative z-30 border-b border-divider bg-page'}>
      <div className="page-container flex h-18 items-center justify-between gap-6 lg:h-20">
        <Link to={`/${lang}`} aria-label={t('a11y.homeLink')} className="shrink-0 rounded-sm">
          <Logo theme={dark ? 'dark' : 'light'} />
        </Link>

        <nav aria-label={t('a11y.mainNav')} className="hidden lg:block">
          <ul className="flex items-center gap-8">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} end className={`rounded-sm text-body-s-medium transition-colors ${linkClass}`}>
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-4 lg:flex">
          <LanguageSwitch theme={dark ? 'dark' : 'light'} />
          <ButtonLink to={`/${lang}/fleet`} variant={dark ? 'gold' : 'primary'} size="sm">
            {t('nav.bookCar')}
          </ButtonLink>
        </div>

        <button
          type="button"
          className={`inline-flex size-11 items-center justify-center rounded-control lg:hidden ${dark ? 'text-fg-inverse' : 'text-fg'}`}
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? t('a11y.closeMenu') : t('a11y.openMenu')}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X aria-hidden strokeWidth={1.75} /> : <Menu aria-hidden strokeWidth={1.75} />}
        </button>
      </div>

      <div id={menuId} hidden={!open} className="border-t border-divider bg-page lg:hidden">
        <nav aria-label={t('a11y.mainNav')} className="page-container flex flex-col gap-6 py-6">
          <ul className="flex flex-col gap-1">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end
                  className="flex min-h-11 items-center rounded-control text-title text-fg"
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <LanguageSwitch className="self-start" />
          <ButtonLink to={`/${lang}/fleet`} variant="gold" fullWidth onClick={() => setOpen(false)}>
            {t('nav.bookCar')}
          </ButtonLink>
        </nav>
      </div>
    </header>
  );
}
