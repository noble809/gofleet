import { expect, test } from '@playwright/test';
import { mockSupabase } from './supabase-mock';

// Account flows through the real supabase-js client, against a mocked Supabase API.

test('sign in → guest bookings claimed → My bookings → save details → sign out', async ({ page }) => {
  const calls = await mockSupabase(page);

  await page.goto('/en/account/bookings');
  await expect(page).toHaveURL(/\/en\/account\/signin\?next=%2Fen%2Faccount%2Fbookings/);

  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/\/en\/account\/bookings$/);
  expect(calls).toContain('POST /auth/v1/token');
  expect(calls).toContain('POST /rest/v1/rpc/claim_guest_bookings');

  await expect(page.getByRole('heading', { level: 1, name: 'My bookings' })).toBeVisible();
  await expect(page.getByText('Signed in as ada@example.com')).toBeVisible();
  const upcoming = page.getByRole('region', { name: 'Upcoming' });
  await expect(upcoming.getByText('Range Rover Sport')).toBeVisible();
  await expect(upcoming.getByText('Confirmed')).toBeVisible();
  await expect(upcoming.getByText('£700.00')).toBeVisible();
  const past = page.getByRole('region', { name: 'Past' });
  await expect(past.getByText('BMW X5')).toBeVisible();
  await expect(past.getByText('Returned')).toBeVisible();
  await expect(past.getByText('Refunded in full')).toBeVisible(); // the cancelled Taycan
  await expect(page.getByRole('banner').getByRole('link', { name: 'My bookings' })).toBeVisible();

  await expect(page.getByLabel('Full name')).toHaveValue('Ada Lovelace');
  await page.getByLabel('Phone').fill('+44 20 0000 0000');
  await page.getByRole('button', { name: 'Save details' }).click();
  await expect(page.getByText('Details saved.')).toBeVisible();
  expect(calls).toContain('PATCH /rest/v1/profiles');

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible();
});

test('a wrong password shows a clear message', async ({ page }) => {
  await mockSupabase(page, { wrongPassword: true });
  await page.goto('/en/account/signin');
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Password').fill('nope-nope');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.');
});

test('sign up: existing email, then a confirmation email — in French', async ({ page }) => {
  await mockSupabase(page, { signUp: 'taken' });
  await page.goto('/fr/account/signup');
  await page.getByLabel('Nom complet').fill('Ada Lovelace');
  await page.getByLabel('E-mail').fill('ada@example.com');
  await page.getByLabel('Mot de passe').fill('court');
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByText('Utilisez au moins 8 caractères.')).toBeVisible();

  await page.getByLabel('Mot de passe').fill('correct horse battery');
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByRole('alert')).toContainText('Un compte utilise déjà cette adresse e-mail');

  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await mockSupabase(page, { signUp: 'needsConfirmation' });
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByRole('status')).toContainText('nous avons envoyé un lien à ada@example.com');
});

test('a booking cancelled by staff shows the full refund, without next steps', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('/en/account/signin?next=%2Fen%2Faccount%2Fbookings');
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await page.getByRole('link', { name: /GF-MAN-30303/ }).click();
  await expect(page).toHaveURL(/\/en\/booking\/GF-MAN-30303$/);
  await expect(page.getByRole('heading', { level: 1, name: 'This booking was cancelled' })).toBeVisible();
  await expect(page.getByText('We refunded £330.00 in full on 20 Nov 2026.', { exact: false })).toBeVisible();
  await expect(page.getByText('Refunded', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Next steps' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add to calendar' })).toHaveCount(0);
});
