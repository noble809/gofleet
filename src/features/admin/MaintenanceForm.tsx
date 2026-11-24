import { Wrench } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { InlineStatus } from '@/components/InlineStatus';
import { Input } from '@/components/Input';
import { Select } from '@/components/Select';
import { adminApi } from '@/lib/api/admin';
import { AdminError } from '@/lib/api/adminErrors';
import { carName } from '@/lib/car';
import { addDays, joinWallTime, wallTimeToUtc } from '@/lib/dates';
import type { AdminCar } from '@/types/admin';

interface MaintenanceFormProps {
  cars: AdminCar[];
  today: string;
  onAdded: () => void;
}

/**
 * Block a car for whole days on its branch's calendar: [first day 00:00, day after last 00:00).
 * The database refuses a block that overlaps a booking (and vice versa).
 */
export function MaintenanceForm({ cars, today, onAdded }: MaintenanceFormProps) {
  const { t } = useTranslation('admin');
  const [carId, setCarId] = useState(cars[0]?.id ?? '');
  const [first, setFirst] = useState(today);
  const [last, setLast] = useState(today);
  const [reason, setReason] = useState('');
  const [state, setState] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!first || !last || last < first) {
      setState({ tone: 'danger', text: t('availability.dayOrder') });
      return;
    }
    const car = cars.find((c) => c.id === carId);
    if (!car) return;
    const tz = car.currency === 'EUR' ? 'Europe/Paris' : 'Europe/London';
    setBusy(true);
    setState(null);
    try {
      await adminApi.addMaintenance({
        carId,
        from: wallTimeToUtc(joinWallTime(first, '00:00'), tz),
        to: wallTimeToUtc(joinWallTime(addDays(last, 1), '00:00'), tz),
        reason: reason.trim(),
      });
      setState({ tone: 'success', text: t('availability.added') });
      setReason('');
      onAdded();
    } catch (error) {
      setState({ tone: 'danger', text: t(`errors.${error instanceof AdminError ? error.code : 'generic'}`) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} aria-labelledby="maintenance-title" className="flex flex-col gap-4 rounded-card border border-divider bg-surface p-5">
      <h2 id="maintenance-title" className="flex items-center gap-2 text-heading-s text-fg">
        <Wrench aria-hidden className="size-5 text-fg-accent" strokeWidth={1.75} />
        {t('availability.block')}
      </h2>
      <div className="grid gap-3 @3xl:grid-cols-[2fr_1fr_1fr_2fr_auto] @3xl:items-end">
        <Select label={t('availability.car')} value={carId} onChange={(e) => setCarId(e.target.value)}>
          {cars.map((c) => (
            <option key={c.id} value={c.id}>
              {carName(c)} — {c.branchName}
            </option>
          ))}
        </Select>
        <Input type="date" label={t('availability.from')} min={today} value={first} onChange={(e) => setFirst(e.target.value)} />
        <Input type="date" label={t('availability.to')} min={first} value={last} onChange={(e) => setLast(e.target.value)} />
        <Input
          label={t('availability.reason')}
          placeholder={t('availability.reasonPlaceholder')}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <Button type="submit" variant="primary" disabled={busy}>
          {t('availability.add')}
        </Button>
      </div>
      <div aria-live="polite">{state && <InlineStatus tone={state.tone} text={state.text} />}</div>
    </form>
  );
}
