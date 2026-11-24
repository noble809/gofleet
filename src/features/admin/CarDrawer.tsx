import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { InlineStatus } from '@/components/InlineStatus';
import { Input } from '@/components/Input';
import { Select } from '@/components/Select';
import { TextArea } from '@/components/TextArea';
import { adminApi } from '@/lib/api/admin';
import { AdminError } from '@/lib/api/adminErrors';
import { carName } from '@/lib/car';
import { formatPrice } from '@/lib/format';
import type { AdminCar, AdminCarInput, CategoryPrices } from '@/types/admin';
import type { Branch, CarCategory, Fuel, Transmission } from '@/types/domain';
import { CATEGORIES, TRANSMISSIONS } from '../search/searchParams';
import { parseMajor, slugify, toMajor } from './money';

const FUELS: Fuel[] = ['petrol', 'diesel', 'hybrid', 'electric'];

interface CarDrawerProps {
  car: AdminCar | null;
  branches: Branch[];
  prices: CategoryPrices | null;
  onClose: () => void;
  onSaved: () => void;
}

interface FormState {
  make: string;
  model: string;
  year: string;
  branchId: string;
  slug: string;
  category: CarCategory;
  seats: string;
  doors: string;
  luggage: string;
  transmission: Transmission;
  fuel: Fuel;
  rangeKm: string;
  price: string;
  descriptionEn: string;
  descriptionFr: string;
  isActive: boolean;
}

type Errors = Partial<Record<keyof FormState, string>>;

function initial(car: AdminCar | null, branches: Branch[]): FormState {
  return {
    make: car?.make ?? '',
    model: car?.model ?? '',
    year: String(car?.year ?? new Date().getFullYear()),
    branchId: car?.branchId ?? branches[0]?.id ?? '',
    slug: car?.slug ?? '',
    category: car?.category ?? 'suv',
    seats: String(car?.seats ?? 5),
    doors: String(car?.doors ?? 5),
    luggage: String(car?.luggage ?? 3),
    transmission: car?.transmission ?? 'automatic',
    fuel: car?.fuel ?? 'petrol',
    rangeKm: car?.rangeKm ? String(car.rangeKm) : '',
    price: toMajor(car?.dailyPriceOverride ?? null),
    descriptionEn: car?.descriptionEn ?? '',
    descriptionFr: car?.descriptionFr ?? '',
    isActive: car?.isActive ?? true,
  };
}

/** Edit drawer (screen 12): every car field, with the category price shown as the default. */
export function CarDrawer({ car, branches, prices, onClose, onSaved }: CarDrawerProps) {
  const { t } = useTranslation('admin');
  const [form, setForm] = useState<FormState>(() => initial(car, branches));
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const branch = branches.find((b) => b.id === form.branchId);
  const categoryPrice = branch && prices ? prices[branch.currency][form.category] : null;
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('input, select')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function validate(): Errors {
    const e: Errors = {};
    const int = (key: keyof FormState, min: number, max: number) => {
      const n = Number(form[key]);
      if (!Number.isInteger(n) || n < min || n > max) e[key] = t('car.errors.number', { min, max });
    };
    if (!form.make.trim()) e.make = t('car.errors.required');
    if (!form.model.trim()) e.model = t('car.errors.required');
    int('year', 2000, 2100);
    int('seats', 1, 9);
    int('doors', 2, 5);
    int('luggage', 0, 10);
    if (form.fuel === 'electric') int('rangeKm', 1, 2000);
    const slug = form.slug || slugify(form.make, form.model, branch?.city ?? '');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) e.slug = t('car.errors.slug');
    const price = parseMajor(form.price);
    if (price !== null && (Number.isNaN(price) || price <= 0)) e.price = t('car.errors.price');
    return e;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    const input: AdminCarInput = {
      slug: form.slug || slugify(form.make, form.model, branch?.city ?? ''),
      branchId: form.branchId,
      make: form.make.trim(),
      model: form.model.trim(),
      year: Number(form.year),
      category: form.category,
      seats: Number(form.seats),
      doors: Number(form.doors),
      luggage: Number(form.luggage),
      transmission: form.transmission,
      fuel: form.fuel,
      rangeKm: form.fuel === 'electric' ? Number(form.rangeKm) : null,
      dailyPriceOverride: parseMajor(form.price),
      descriptionEn: form.descriptionEn.trim(),
      descriptionFr: form.descriptionFr.trim(),
      isActive: form.isActive,
    };
    setBusy(true);
    try {
      await adminApi.saveCar(input, car?.id);
      onSaved();
    } catch (error) {
      setFailure(t(`errors.${error instanceof AdminError ? error.code : 'generic'}`));
      setBusy(false);
    }
  }

  const title = car ? t('car.titleEdit', { car: carName(car) }) : t('car.titleNew');
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label={t('car.close')} tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-inverse/40" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="car-drawer-title"
        className="relative flex h-full w-full max-w-[26rem] flex-col overflow-y-auto border-l border-divider bg-surface shadow-floating"
      >
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="car-drawer-title" className="text-heading-m text-fg">
              {title}
            </h2>
            <button type="button" onClick={onClose} aria-label={t('car.close')} className="flex size-11 items-center justify-center rounded-control text-fg hover:bg-subtle">
              <X aria-hidden className="size-5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label={t('car.make')} value={form.make} onChange={(e) => set('make', e.target.value)} error={errors.make} />
            <Input label={t('car.model')} value={form.model} onChange={(e) => set('model', e.target.value)} error={errors.model} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label={t('car.year')} inputMode="numeric" value={form.year} onChange={(e) => set('year', e.target.value)} error={errors.year} />
            <Select label={t('car.category')} value={form.category} onChange={(e) => set('category', e.target.value as CarCategory)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`category.${c}`, { ns: 'common' })}
                </option>
              ))}
            </Select>
          </div>
          <Select label={t('car.branch')} value={form.branchId} onChange={(e) => set('branchId', e.target.value)}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.currency})
              </option>
            ))}
          </Select>
          <Input
            label={t('car.slug')}
            hint={t('car.slugHint')}
            placeholder={slugify(form.make, form.model, branch?.city ?? '')}
            value={form.slug}
            onChange={(e) => set('slug', e.target.value)}
            error={errors.slug}
          />
          <div className="grid grid-cols-3 gap-3">
            <Input label={t('car.seats')} inputMode="numeric" value={form.seats} onChange={(e) => set('seats', e.target.value)} error={errors.seats} />
            <Input label={t('car.doors')} inputMode="numeric" value={form.doors} onChange={(e) => set('doors', e.target.value)} error={errors.doors} />
            <Input label={t('car.luggage')} inputMode="numeric" value={form.luggage} onChange={(e) => set('luggage', e.target.value)} error={errors.luggage} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label={t('car.transmission')} value={form.transmission} onChange={(e) => set('transmission', e.target.value as Transmission)}>
              {TRANSMISSIONS.map((tr) => (
                <option key={tr} value={tr}>
                  {t(`transmission.${tr}`, { ns: 'common' })}
                </option>
              ))}
            </Select>
            <Select label={t('car.fuel')} value={form.fuel} onChange={(e) => set('fuel', e.target.value as Fuel)}>
              {FUELS.map((f) => (
                <option key={f} value={f}>
                  {t(`fuel.${f}`, { ns: 'common' })}
                </option>
              ))}
            </Select>
          </div>
          {form.fuel === 'electric' && (
            <Input label={t('car.range')} inputMode="numeric" value={form.rangeKm} onChange={(e) => set('rangeKm', e.target.value)} error={errors.rangeKm} />
          )}
          <Input
            label={t('car.priceOverride', { currency: branch?.currency ?? '' })}
            hint={
              categoryPrice !== null && branch
                ? t('car.priceOverrideHint', {
                    category: t(`category.${form.category}`, { ns: 'common' }),
                    price: formatPrice(categoryPrice, branch.currency, 'en'),
                  })
                : undefined
            }
            inputMode="decimal"
            value={form.price}
            onChange={(e) => set('price', e.target.value)}
            error={errors.price}
          />
          <TextArea label={t('car.descriptionEn')} value={form.descriptionEn} onChange={(e) => set('descriptionEn', e.target.value)} />
          <TextArea label={t('car.descriptionFr')} lang="fr-FR" value={form.descriptionFr} onChange={(e) => set('descriptionFr', e.target.value)} />
          <Checkbox label={t('car.active')} checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} />
          {failure && (
            <div role="alert">
              <InlineStatus tone="danger" text={failure} />
            </div>
          )}
          <Button type="submit" variant="gold" fullWidth disabled={busy}>
            {t('car.save')}
          </Button>
        </form>
      </div>
    </div>
  );
}
