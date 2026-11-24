import { expect, test, type Page } from '@playwright/test';
import { mockSupabase } from './supabase-mock';

// The admin access guard through the real supabase-js client, against a mocked Supabase API.
// The database enforces the same roles with RLS (tests/db); this is the UI side.

async function signInFromAdmin(page: Page) {
  await page.goto('/admin/fleet');
  await expect(page).toHaveURL(/\/en\/account\/signin\?next=%2Fadmin%2Ffleet$/);
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Password').fill('correct horse battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/admin\/fleet$/);
}

test('signed out: sent to sign in, then back to the admin page; customers see "Staff only"', async ({ page }) => {
  await mockSupabase(page);
  await signInFromAdmin(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Staff only' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Admin' })).toHaveCount(0);
});

test('staff get the admin area, read-only where only admins can edit', async ({ page }) => {
  const calls = await mockSupabase(page, { role: 'staff' });
  await signInFromAdmin(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Fleet' })).toBeVisible();
  expect(calls).toContain('GET /rest/v1/profiles');

  await expect(page.getByText(/^Demo mode/)).toHaveCount(0);
  const sidebar = page.getByRole('complementary');
  await expect(sidebar.getByText('ada@example.com')).toBeVisible();
  await expect(sidebar.getByText('Staff', { exact: true }).last()).toBeVisible();
  await expect(page.getByText('Only admins can change this.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add a car' })).toHaveCount(0);

  await sidebar.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/en$/);
});
