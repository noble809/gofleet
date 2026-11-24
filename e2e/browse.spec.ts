import { expect, test } from '@playwright/test';

// Browsing in both markets (demo mode). The booking-flow e2e (EN + FR) comes with the booking milestone.

test('the root redirects to a language and sets <html lang>', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('search from the home page lists English cars in pounds', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('button', { name: 'Search cars' }).click();

  await expect(page).toHaveURL(/\/en\/fleet\?.*from=.*to=/);
  await expect(page.getByRole('heading', { name: /7 cars available/ })).toBeVisible();
  const prices = page.locator('article').getByText(/^£\d/);
  await expect(prices.first()).toBeVisible();
  await expect(page.locator('article').getByText('€')).toHaveCount(0);
});

test('switching to FR · € changes language, market and currency together', async ({ page, isMobile }) => {
  await page.goto('/en/fleet?category=suv');
  if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'Français, prix en euros' }).first().click();

  await expect(page).toHaveURL(/\/fr\/fleet\?category=suv/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr-FR');
  await expect(page.getByRole('heading', { level: 1, name: 'Notre flotte' })).toBeVisible();
  await expect(page.locator('article').first()).toContainText('€');
  await expect(page.locator('article').getByText('£')).toHaveCount(0);
});

test('filters narrow the list and can be reset', async ({ page, isMobile }) => {
  await page.goto('/en/fleet');
  if (isMobile) await page.getByRole('button', { name: /Filters/ }).click();
  await page.getByRole('button', { name: 'Van', exact: true }).click();
  await expect(page).toHaveURL(/category=van/);
  await expect(page.locator('article')).toHaveCount(1);
  await page.getByRole('button', { name: 'Reset all' }).click();
  await expect(page.locator('article')).toHaveCount(7);
});

test('a car page checks availability and estimates the rental', async ({ page }) => {
  await page.goto('/en/fleet/range-rover-sport-london');
  await expect(page.getByRole('heading', { level: 1, name: 'Range Rover Sport' })).toBeVisible();
  await expect(page.getByText('Available for your dates')).toBeVisible();
  await expect(page.getByText('3 days × £145')).toBeVisible();
  await expect(page.getByText('£435.00')).toBeVisible();
});

test('unknown pages show a 404', async ({ page }) => {
  await page.goto('/en/nowhere');
  await expect(page.getByRole('heading', { name: 'This page took a wrong turn' })).toBeVisible();
  await page.goto('/de');
  await expect(page.getByRole('heading', { name: 'This page took a wrong turn' })).toBeVisible();
});

test.describe('locations map', () => {
  // Keep the tests off the tile server: pins, circles and popups don't need the basemap.
  test.beforeEach(async ({ page }) => {
    await page.route('https://tile.openstreetmap.org/**', (route) => route.abort());
  });

  test('pins every English branch and opens one from its card', async ({ page }) => {
    await page.goto('/en');
    const map = page.getByRole('figure', { name: 'Branch map' });
    await map.scrollIntoViewIfNeeded();
    await expect(map.locator('.gf-pin')).toHaveCount(3);
    await expect(map.getByRole('button', { name: "London King's Cross" })).toBeVisible();

    const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Manchester Piccadilly' }) });
    await card.getByRole('button', { name: 'Show on map' }).click();
    const popup = map.locator('.leaflet-popup');
    await expect(popup).toContainText('Manchester Piccadilly');
    await expect(popup).toContainText(/Delivery within \d+ km/);
    await expect(popup.getByRole('button', { name: 'Close' })).toBeVisible();

    await popup.getByRole('link', { name: /at this branch/ }).click();
    await expect(page).toHaveURL(/\/en\/fleet\?branch=manchester-piccadilly/);
  });

  test('shows the French branches with French controls', async ({ page }) => {
    await page.goto('/fr');
    const map = page.getByRole('figure', { name: 'Carte des agences' });
    await map.scrollIntoViewIfNeeded();
    await expect(map.locator('.gf-pin')).toHaveCount(4);
    await expect(map.getByRole('button', { name: 'Zoom avant' })).toBeVisible();

    await map.getByRole('button', { name: 'Lyon Part-Dieu' }).click();
    await expect(map.locator('.leaflet-popup')).toContainText('Livraison dans un rayon de');
  });
});
