import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { InlineStatus } from '@/components/InlineStatus';
import { heroPhoto } from '@/lib/images';
import { isDemoMode } from '@/lib/supabase';
import { useDocumentTitle } from '@/lib/useDocumentTitle';

interface AuthLayoutProps {
  title: string;
  intro?: string;
  metaTitle: string;
  children: ReactNode;
}

/**
 * Sign in / sign up / password pages: the form on the left, an ink panel on the right
 * (screen 10). The panel shows the hero photo once src/assets/hero.jpg exists (lib/images.ts).
 */
export function AuthLayout({ title, intro, metaTitle, children }: AuthLayoutProps) {
  const { t } = useTranslation('account');
  useDocumentTitle(metaTitle);

  return (
    <div className="page-container py-10 lg:py-16">
      <div className="grid overflow-hidden rounded-lg border border-divider bg-surface shadow-card lg:grid-cols-2">
        <div className="flex flex-col gap-6 p-6 sm:p-10 lg:p-14">
          <div className="flex flex-col gap-2">
            <h1 className="text-heading-l text-fg">{title}</h1>
            {intro && <p className="text-body-m text-fg-secondary">{intro}</p>}
          </div>
          {isDemoMode && <InlineStatus tone="info" text={t('demo')} />}
          {children}
        </div>
        <aside className="relative isolate hidden flex-col justify-end gap-6 overflow-hidden bg-inverse p-14 text-fg-inverse lg:flex">
          {heroPhoto ? (
            <>
              <img src={heroPhoto} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
              <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-t from-hero-from to-hero-to" />
            </>
          ) : (
            <div aria-hidden className="absolute inset-0 -z-10 bg-radial-[at_80%_20%] from-accent/30 via-inverse-raised/40 to-transparent to-70%" />
          )}
          <h2 className="text-heading-l">{t('side.title')}</h2>
          <p className="text-body-l text-fg-inverse-secondary">{t('side.body')}</p>
          <ul className="flex flex-col gap-3 text-body-m">
            {(['one', 'two', 'three'] as const).map((key) => (
              <li key={key} className="flex items-start gap-3">
                <Check aria-hidden className="mt-1 size-4 shrink-0 text-accent" strokeWidth={2.25} />
                {t(`side.points.${key}`)}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
