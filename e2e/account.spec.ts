import { expect, test } from '@playwright/test';

// Demo mode (no Supabase): account pages render, explain themselves, and don't pretend to work.

test('My bookings asks you to sign in first', async ({ page }) => {
  await page.goto('/en/account/bookings');
  await expect(page).toHaveURL(/\/en\/account\/signin\?next=/);
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await expect(page.getByText('Accounts need a Supabase project')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeDisabled();
});

test('the nav links to sign in; sign up and reset are reachable', async ({ page, isMobile }) => {
  await page.goto('/en/fleet');
  if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'Sign in' }).first().click();
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Create an account' })).toBeVisible();
  await page.goto('/fr/account/reset');
  await expect(page.getByRole('heading', { level: 1, name: 'Réinitialiser votre mot de passe' })).toBeVisible();
});

test('the driver step offers to sign in, coming back to the same step', async ({ page }) => {
  const day = (o: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + o);
    return d.toISOString().slice(0, 10);
  };
  await page.goto(`/en/book/bmw-x5-heathrow/dates?from=${day(10)}T10:00&to=${day(12)}T10:00`);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Extras' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Driver & licence' })).toBeVisible();
  const link = page.getByRole('link', { name: 'Sign in to fill in your details' });
  await expect(link).toHaveAttribute('href', '/en/account/signin?next=%2Fen%2Fbook%2Fbmw-x5-heathrow%2Fdriver');
});
