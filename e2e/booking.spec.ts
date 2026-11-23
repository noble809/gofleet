import { expect, test, type Page } from '@playwright/test';

/**
 * Booking flow in both markets, in demo mode (no Supabase/Stripe), up to the payment
 * step — which explains that payment needs real test keys. The payment itself is covered
 * by tests/db/payments.test.ts against the real database logic.
 */

const day = (offset: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
// Four days, ten days from now, 10:00 → 10:00 (the design sample).
const FROM = day(10);
const TO = day(14);
const LICENCE = { name: 'licence.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) };

async function fillDriver(page: Page, labels: Record<string, string>, values: { name: string; country: string }) {
  await page.getByLabel(labels.contactName, { exact: true }).fill(values.name);
  await page.getByLabel(labels.email, { exact: true }).fill('ada@example.com');
  await page.getByLabel(labels.driverName).fill(values.name);
  await page.getByLabel(labels.dob).fill('1990-12-10');
  await page.getByLabel(labels.licence).fill('LOVEL912100A99AB');
  await page.getByLabel(labels.country).selectOption(values.country);
  await page.getByLabel(labels.expiry).fill(day(2000));
  await page.getByLabel(labels.front).setInputFiles(LICENCE);
  await page.getByLabel(labels.back).setInputFiles(LICENCE);
  await page.getByLabel(labels.held).check();
}

test('EN: book the Range Rover Sport in London — £700 with Full protection and a child seat', async ({ page }) => {
  await page.goto(`/en/fleet/range-rover-sport-london?from=${FROM}T10:00&to=${TO}T10:00`);
  await page.getByRole('link', { name: 'Continue to booking' }).click();

  // 1. Dates & place (pre-filled from the car page)
  await expect(page).toHaveURL(/\/en\/book\/range-rover-sport-london\/dates/);
  await expect(page.getByRole('heading', { level: 1, name: 'Dates & place' })).toBeVisible();
  await expect(page.getByText('Available for your dates')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();

  // 2. Extras
  await expect(page.getByRole('heading', { level: 1, name: 'Extras' })).toBeVisible();
  await page.getByText('Full', { exact: true }).click(); // the option card's visible label
  await expect(page.getByRole('radio', { name: /^Full/ })).toBeChecked();
  await page.getByRole('button', { name: 'Add one: Child seat' }).click();
  await expect(page.locator('aside').getByText('£700.00')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();

  // 3. Driver & licence — validation first
  await expect(page.getByRole('heading', { level: 1, name: 'Driver & licence' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(page.getByRole('alert')).toContainText('fields need your attention');
  await expect(page.getByLabel('Full name', { exact: true })).toBeFocused();

  await fillDriver(
    page,
    {
      contactName: 'Full name',
      email: 'Email',
      driverName: 'Full name as on the licence',
      dob: 'Date of birth',
      licence: 'Licence number',
      country: 'Issuing country',
      expiry: 'Expiry date',
      front: 'Front of licence',
      back: 'Back of licence',
      held: 'This driver has held a full driving licence',
    },
    { name: 'Ada Lovelace', country: 'GB' },
  );
  await page.getByRole('button', { name: 'Continue to payment' }).click();

  // 4. Payment — demo mode explains what's needed; nothing is charged
  await expect(page.getByRole('heading', { level: 1, name: 'Payment' })).toBeVisible();
  await expect(page.getByText('Online payment needs a Supabase project')).toBeVisible();
  await expect(page.getByText('Ada Lovelace', { exact: true })).toBeVisible();
  await expect(page.locator('aside').getByText('£700.00')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pay securely' })).toBeDisabled();
});

test('FR: réserver à Paris — 816,00 € en euros, avec le calendrier', async ({ page, isMobile }) => {
  await page.goto('/fr/book/range-rover-sport-paris/dates');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr-FR');
  await expect(page.getByRole('heading', { level: 1, name: 'Dates & lieu' })).toBeVisible();

  // Pick the dates on the calendar (weeks start on Monday).
  await expect(page.locator('thead th').first()).toHaveText(/lun/);
  for (const date of [FROM, TO]) {
    const button = page.locator(`[data-date="${date}"]`);
    while (!(await button.isVisible())) await page.getByRole('button', { name: 'Mois suivant' }).click();
    await button.click();
  }
  await expect(page.getByText('Disponible à vos dates')).toBeVisible();
  await page.getByRole('button', { name: 'Continuer', exact: true }).click();

  await page.getByText('Intégrale', { exact: true }).click();
  await page.getByRole('button', { name: 'En ajouter un : Siège enfant' }).click();
  const total = page.locator('aside').getByText(/816,00\s€/);
  if (!isMobile) await expect(total).toBeVisible();
  await expect(page.locator('aside')).not.toContainText('£');
  await page.getByRole('button', { name: 'Continuer', exact: true }).click();

  await fillDriver(
    page,
    {
      contactName: 'Nom complet',
      email: 'E-mail',
      driverName: 'Nom complet figurant sur le permis',
      dob: 'Date de naissance',
      licence: 'Numéro de permis',
      country: 'Pays de délivrance',
      expiry: "Date d'expiration",
      front: 'Recto du permis',
      back: 'Verso du permis',
      held: 'Ce conducteur est titulaire du permis',
    },
    { name: 'Ada Lovelace', country: 'FR' },
  );
  await page.getByRole('button', { name: 'Continuer vers le paiement' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Paiement' })).toBeVisible();
  await expect(page.locator('aside').getByText(/816,00\s€/)).toBeVisible();
});

test('later steps send you back to the first unfinished one', async ({ page }) => {
  await page.goto('/en/book/bmw-x5-heathrow/checkout');
  await expect(page).toHaveURL(/\/en\/book\/bmw-x5-heathrow\/dates$/);
});

test('an additional driver adds a second licence form', async ({ page }) => {
  await page.goto(`/en/book/volvo-xc90-manchester/dates?from=${FROM}T10:00&to=${TO}T10:00`);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Extras' })).toBeVisible();
  await page.getByRole('button', { name: 'Add one: Additional driver' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Additional driver 1' })).toBeVisible();
});

test('the confirmation page offers a lookup when the booking is not yours', async ({ page }) => {
  await page.goto('/en/booking/GF-LON-12345');
  await expect(page.getByRole('heading', { name: 'Find your booking' })).toBeVisible();
});
