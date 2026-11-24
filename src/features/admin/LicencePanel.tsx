import { CheckCircle2, ExternalLink, RotateCcw, XCircle } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { adminApi } from '@/lib/api/admin';
import { formatLongDate } from '@/lib/format';
import type { AdminBookingDetail, LicenceStatus } from '@/types/admin';
import { useAdmin } from './AdminContext';
import { LicenceBadge } from './LicenceBadge';

interface LicencePanelProps {
  booking: AdminBookingDetail;
  busy: boolean;
  onSetLicence: (status: LicenceStatus) => void;
}

/**
 * Drivers and the licence check. Photos are in a PRIVATE bucket: staff open them
 * through a signed URL that expires after 5 minutes, created on click.
 */
export function LicencePanel({ booking, busy, onSetLicence }: LicencePanelProps) {
  const { t } = useTranslation('admin');
  const { demo } = useAdmin();
  const [opening, setOpening] = useState<string | null>(null);
  const regions = new Intl.DisplayNames(['en-GB'], { type: 'region' });

  async function openPhoto(path: string) {
    setOpening(path);
    const url = await adminApi.licencePhotoUrl(path);
    setOpening(null);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  }

  return (
    <section aria-labelledby="licence-title" className="flex flex-col gap-5 rounded-card border border-divider bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="licence-title" className="text-heading-s text-fg">
          {t('detail.drivers')}
        </h2>
        {booking.status !== 'cancelled' && <LicenceBadge status={booking.licenceStatus} />}
      </div>

      {booking.drivers.map((d) => (
        <div key={d.id} className="flex flex-col gap-3 rounded-md border border-divider p-4">
          <p className="text-overline text-fg-secondary">{d.isPrimary ? t('detail.mainDriver') : t('detail.additionalDriver')}</p>
          <p className="text-title text-fg">{d.fullName}</p>
          <dl className="grid gap-x-6 gap-y-2 text-body-s @2xl:grid-cols-2">
            {[
              [t('detail.dob'), formatLongDate(new Date(`${d.dateOfBirth}T12:00:00Z`), 'en', 'UTC')],
              [t('detail.licenceNumber'), d.licenceNumber],
              [t('detail.country'), regions.of(d.licenceCountry) ?? d.licenceCountry],
              [t('detail.issued'), d.licenceIssuedOn ? formatLongDate(new Date(`${d.licenceIssuedOn}T12:00:00Z`), 'en', 'UTC') : '—'],
              [t('detail.expiry'), formatLongDate(new Date(`${d.licenceExpiry}T12:00:00Z`), 'en', 'UTC')],
              [t('detail.held3'), d.heldThreeYears ? t('detail.yes') : t('detail.no')],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-fg-secondary">{label}</dt>
                <dd className="text-right font-medium text-fg">{value}</dd>
              </div>
            ))}
          </dl>
          {demo ? (
            <p className="text-caption text-fg-secondary">{t('detail.photosDemo')}</p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-caption text-fg-secondary">{t('detail.photos')}:</span>
              {d.licenceFrontPath || d.licenceBackPath ? (
                (
                  [
                    ['front', d.licenceFrontPath],
                    ['back', d.licenceBackPath],
                  ] as const
                ).map(([side, path]) =>
                  path ? (
                    <Button
                      key={side}
                      variant="secondary"
                      size="sm"
                      disabled={opening === path}
                      onClick={() => openPhoto(path)}
                      aria-label={t('detail.openPhoto', { side: t(`detail.${side}`).toLowerCase() })}
                    >
                      <ExternalLink aria-hidden className="size-3.5" />
                      {t(`detail.${side}`)}
                    </Button>
                  ) : (
                    <span key={side} className="text-caption text-fg-secondary">
                      {t(`detail.${side}`)}: {t('detail.photoMissing')}
                    </span>
                  ),
                )
              ) : (
                <span className="text-caption text-fg-secondary">{t('detail.photosNone')}</span>
              )}
            </div>
          )}
        </div>
      ))}

      {/* Nothing to check once the booking is over or cancelled. */}
      {booking.status !== 'cancelled' && booking.status !== 'returned' && (
      <div className="flex flex-col gap-3 border-t border-divider pt-4">
        <p className="text-body-s text-fg-secondary">{t('detail.licenceIntro')}</p>
        <div className="flex flex-wrap gap-2">
          {booking.licenceStatus !== 'checked' && (
            <Button variant="primary" size="sm" disabled={busy} onClick={() => onSetLicence('checked')}>
              <CheckCircle2 aria-hidden className="size-4" />
              {t('detail.markChecked')}
            </Button>
          )}
          {booking.licenceStatus !== 'rejected' && (
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => onSetLicence('rejected')}>
              <XCircle aria-hidden className="size-4" />
              {t('detail.markRejected')}
            </Button>
          )}
          {booking.licenceStatus !== 'pending' && (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => onSetLicence('pending')}>
              <RotateCcw aria-hidden className="size-4" />
              {t('detail.resetLicence')}
            </Button>
          )}
        </div>
      </div>
      )}
    </section>
  );
}
