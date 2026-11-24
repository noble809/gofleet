import { useTranslation } from 'react-i18next';
import { InlineStatus } from '@/components/InlineStatus';
import { useDocumentTitle } from '@/lib/useDocumentTitle';
import { useAdmin } from './AdminContext';
import { DeliveryFeeRow } from './DeliveryFeeRow';
import { PricesForm } from './PricesForm';
import { useAdminBranches, useCategoryPrices } from './useAdminData';

/** Screen 20 — prices per category in £ and €, delivery fee per branch (admins only). */
export function SettingsPage() {
  const { t } = useTranslation('admin');
  const { isAdmin } = useAdmin();
  const prices = useCategoryPrices();
  const branches = useAdminBranches();
  useDocumentTitle(t('meta', { page: t('settings.title') }));

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-heading-l text-fg">{t('settings.title')}</h1>
        {!isAdmin && <p className="text-body-s text-fg-secondary">{t('adminOnly')}</p>}
      </header>
      {(prices.status === 'error' || branches.status === 'error') && <InlineStatus tone="danger" text={t('errors.load')} />}
      {prices.data && <PricesForm initial={prices.data} disabled={!isAdmin} />}
      {branches.data && (
        <section aria-labelledby="fees-title" className="flex flex-col gap-4 rounded-card border border-divider bg-surface p-6">
          <div>
            <h2 id="fees-title" className="text-heading-s text-fg">
              {t('settings.delivery')}
            </h2>
            <p className="text-body-s text-fg-secondary">{t('settings.deliveryIntro')}</p>
          </div>
          <ul className="flex flex-col divide-y divide-divider">
            {branches.data.map((b) => (
              <li key={b.id} className="py-3">
                <DeliveryFeeRow branch={b} disabled={!isAdmin} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
