import { CreditCard, IdCard, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/Checkbox';
import { Input } from '@/components/Input';
import { Select } from '@/components/Select';
import { UploadZone } from '@/components/UploadZone';
import { LICENCE_TYPES, LicenceUploadError, uploadLicence } from '@/lib/api/licences';
import { countryOptions } from '@/lib/countries';
import { useLang } from '@/i18n/useLang';
import { fieldId, type DriverDraft, type FieldErrors } from './draft';

interface DriverFieldsProps {
  index: number;
  driver: DriverDraft;
  errors: FieldErrors;
  minExpiry: string;
  today: string;
  onChange: (patch: Partial<DriverDraft>) => void;
}

/** Driver & licence details for one driver: identity, licence, both photos, 3-year checkbox. */
export function DriverFields({ index, driver, errors, minExpiry, today, onChange }: DriverFieldsProps) {
  const { t } = useTranslation('booking');
  const lang = useLang();
  const key = (name: string) => `drivers.${index}.${name}`;
  const error = (name: string) => {
    const code = errors[key(name)];
    return code ? t(code as 'errors.required') : undefined;
  };

  async function upload(file: File, side: 'front' | 'back') {
    try {
      const path = await uploadLicence(file, side);
      onChange({ [side]: { name: file.name, path } });
    } catch (e) {
      const reason = e instanceof LicenceUploadError ? e.reason : 'failed';
      throw new Error(t(`upload.errors.${reason}`), { cause: e });
    }
  }

  return (
    <section aria-labelledby={`driver-${index}-title`} className="flex flex-col gap-5 rounded-card border border-divider bg-surface p-5 sm:p-6">
      <h3 id={`driver-${index}-title`} className="text-heading-s text-fg">
        {index === 0 ? t('driver.mainDriver') : t('driver.additionalDriver', { n: index })}
      </h3>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          id={fieldId(key('fullName'))}
          label={t('driver.fullName')}
          hint={t('driver.fullNameHint')}
          icon={<User />}
          autoComplete={index === 0 ? 'name' : 'off'}
          value={driver.fullName}
          onChange={(e) => onChange({ fullName: e.target.value })}
          error={error('fullName')}
        />
        <Input
          id={fieldId(key('dateOfBirth'))}
          type="date"
          label={t('driver.dateOfBirth')}
          autoComplete={index === 0 ? 'bday' : 'off'}
          max={today}
          value={driver.dateOfBirth}
          onChange={(e) => onChange({ dateOfBirth: e.target.value })}
          error={error('dateOfBirth')}
        />
        <Input
          id={fieldId(key('licenceNumber'))}
          label={t('driver.licenceNumber')}
          icon={<IdCard />}
          autoComplete="off"
          spellCheck={false}
          value={driver.licenceNumber}
          onChange={(e) => onChange({ licenceNumber: e.target.value.toUpperCase() })}
          error={error('licenceNumber')}
        />
        <Select
          id={fieldId(key('licenceCountry'))}
          label={t('driver.licenceCountry')}
          icon={<CreditCard />}
          value={driver.licenceCountry}
          onChange={(e) => onChange({ licenceCountry: e.target.value })}
          error={error('licenceCountry')}
        >
          <option value="">—</option>
          {countryOptions(lang).map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </Select>
        <Input
          id={fieldId(key('licenceIssuedOn'))}
          type="date"
          label={t('driver.issuedOn')}
          max={today}
          value={driver.licenceIssuedOn}
          onChange={(e) => onChange({ licenceIssuedOn: e.target.value })}
          error={error('licenceIssuedOn')}
        />
        <Input
          id={fieldId(key('licenceExpiry'))}
          type="date"
          label={t('driver.expiry')}
          min={minExpiry}
          value={driver.licenceExpiry}
          onChange={(e) => onChange({ licenceExpiry: e.target.value })}
          error={error('licenceExpiry')}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div id={fieldId(key('front'))} tabIndex={-1} className="rounded-md focus:outline-none">
          <UploadZone
            label={t('upload.front')}
            hint={t('upload.hint')}
            accept={LICENCE_TYPES.join(',')}
            fileName={driver.front?.name ?? null}
            onFile={(file) => upload(file, 'front')}
            error={error('front')}
            replaceLabel={t('upload.replace')}
            uploadingLabel={t('upload.uploading')}
          />
        </div>
        <div id={fieldId(key('back'))} tabIndex={-1} className="rounded-md focus:outline-none">
          <UploadZone
            label={t('upload.back')}
            hint={t('upload.hint')}
            accept={LICENCE_TYPES.join(',')}
            fileName={driver.back?.name ?? null}
            onFile={(file) => upload(file, 'back')}
            error={error('back')}
            replaceLabel={t('upload.replace')}
            uploadingLabel={t('upload.uploading')}
          />
        </div>
      </div>
      <p className="-mt-2 text-caption text-fg-secondary">{t('upload.privacy')}</p>

      <Checkbox
        id={fieldId(key('heldThreeYears'))}
        label={t('driver.heldThreeYears')}
        checked={driver.heldThreeYears}
        onChange={(e) => onChange({ heldThreeYears: e.target.checked })}
        error={error('heldThreeYears')}
      />
    </section>
  );
}
