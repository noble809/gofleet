import { Languages, Phone, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { InlineStatus } from '@/components/InlineStatus';
import { Input } from '@/components/Input';
import { Select } from '@/components/Select';
import { updateProfile, type Profile } from '@/lib/api/account';

interface ProfileFormProps {
  userId: string;
  initial: Profile;
}

/** "Save details": name, phone and preferred language, used to fill in the next booking. */
export function ProfileForm({ userId, initial }: ProfileFormProps) {
  const { t } = useTranslation('account');
  const [profile, setProfile] = useState(initial);
  const [state, setState] = useState<'idle' | 'busy' | 'saved' | 'error'>('idle');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setState('busy');
    try {
      await updateProfile(userId, profile);
      setState('saved');
    } catch {
      setState('error');
    }
  }

  const edit = (patch: Partial<Profile>) => {
    setProfile({ ...profile, ...patch });
    setState('idle');
  };

  return (
    <form
      onSubmit={onSubmit}
      aria-labelledby="profile-title"
      className="flex flex-col gap-4 rounded-card border border-divider bg-surface p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id="profile-title" className="text-heading-s text-fg">
          {t('profile.title')}
        </h2>
        <p className="text-body-s text-fg-secondary">{t('profile.intro')}</p>
      </div>
      <Input
        label={t('fields.name')}
        icon={<User />}
        autoComplete="name"
        value={profile.fullName}
        onChange={(e) => edit({ fullName: e.target.value })}
      />
      <Input
        type="tel"
        label={t('fields.phone')}
        icon={<Phone />}
        autoComplete="tel"
        value={profile.phone}
        onChange={(e) => edit({ phone: e.target.value })}
      />
      <Select
        label={t('fields.language')}
        icon={<Languages />}
        value={profile.preferredLocale}
        onChange={(e) => edit({ preferredLocale: e.target.value === 'fr' ? 'fr' : 'en' })}
      >
        <option value="en" lang="en-GB">
          {t('profile.english')}
        </option>
        <option value="fr" lang="fr-FR">
          {t('profile.french')}
        </option>
      </Select>
      <div aria-live="polite">
        {state === 'saved' && <InlineStatus tone="success" text={t('profile.saved')} />}
        {state === 'error' && <InlineStatus tone="danger" text={t('errors.generic')} />}
      </div>
      <Button type="submit" variant="secondary" disabled={state === 'busy'} className="self-start">
        {t('profile.save')}
      </Button>
    </form>
  );
}
