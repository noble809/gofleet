import { expect, test, type Page } from '@playwright/test';

// Admin in demo mode (no Supabase): opens as a demo admin on sample bookings placed around
// today. Demo changes live in the tab, so each test navigates in-app after its first goto.

/** Sidebar on desktop, the "Admin menu" on mobile. */
async function nav(page: Page, isMobile: boolean, name: string) {
  if (isMobile) await page.getByRole('button', { name: 'Admin menu' }).click();
  await page.getByRole('navigation', { name: 'Admin' }).filter({ visible: true }).getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

test('opens in English as a demo admin, every section reachable', async ({ page, isMobile }) => {
  await page.goto('/admin');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB');
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  await expect(page.getByText(/^Demo mode: sample bookings/)).toBeVisible();
  await expect(page.getByText('Cars on rent')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Pick-ups today/ })).toBeVisible();

  for (const name of ['Bookings', 'Fleet', 'Availability', 'Settings', 'Dashboard']) await nav(page, isMobile, name);
});

test('a booking moves along: licence checked, picked up, returned', async ({ page }) => {
  await page.goto('/admin/bookings?q=camille');
  await expect(page.getByText('1 booking', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: /GF-PAR-/ }).click();

  await expect(page.getByRole('heading', { level: 1, name: /^GF-PAR-/ })).toBeVisible();
  const drivers = page.getByRole('region', { name: 'Drivers' });
  await expect(drivers.getByText('To check')).toBeVisible();
  await drivers.getByRole('button', { name: 'Mark licence checked' }).click();
  await expect(page.getByText('Booking updated.')).toBeVisible();
  await expect(drivers.getByText('Checked', { exact: true })).toBeVisible();

  const actions = page.getByRole('region', { name: 'Actions' });
  await actions.getByRole('button', { name: 'Mark picked up' }).click();
  await expect(actions.getByRole('button', { name: 'Mark returned' })).toBeVisible();
  await expect(page.getByRole('main').locator('header').getByText('On rent')).toBeVisible();

  await actions.getByRole('button', { name: 'Mark returned' }).click();
  await expect(actions.getByText('No further actions for this booking.')).toBeVisible();
  // Nothing left to check on a finished booking.
  await expect(drivers.getByRole('button', { name: 'Mark licence checked' })).toHaveCount(0);
});

test('cancelling a paid booking asks first, then refunds it in full', async ({ page }) => {
  await page.goto('/admin/bookings?q=whitmore');
  await page.getByRole('link', { name: /GF-LON-/ }).click();

  const actions = page.getByRole('region', { name: 'Actions' });
  await actions.getByRole('button', { name: 'Cancel booking' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText(/Cancel booking GF-LON-\d+\?/);
  await expect(dialog).toContainText(/The customer gets a full refund of £\d+\.\d{2}/);
  await dialog.getByRole('button', { name: 'Keep booking' }).click();
  await expect(dialog).toHaveCount(0);

  await actions.getByRole('button', { name: 'Cancel booking' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel booking' }).click();
  await expect(actions.getByText('No further actions for this booking.')).toBeVisible();
  await expect(page.getByText('Booking cancelled and refunded.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Payment' }).getByText(/^Refunded £\d+\.\d{2} · /)).toBeVisible();
  await expect(page.getByText('Cancelled by staff')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Progress' })).toHaveCount(0);
});

test('admins edit a car in the drawer; the new price shows in the fleet', async ({ page }) => {
  await page.goto('/admin/fleet');
  await page.getByRole('button', { name: 'Edit Tesla Model Y' }).click();
  const drawer = page.getByRole('dialog', { name: 'Edit Tesla Model Y' });
  await expect(drawer).toBeVisible();
  await drawer.getByLabel(/Own daily price/).fill('109');
  await drawer.getByRole('button', { name: 'Save car' }).click();

  await expect(page.getByText('Car saved.')).toBeVisible();
  await expect(drawer).toHaveCount(0);
  await expect(page.getByText('£109', { exact: true }).filter({ visible: true })).toBeVisible();
});

test('maintenance: an overlap is refused, a free car is blocked, then unblocked', async ({ page }) => {
  await page.goto('/admin/availability');
  const form = page.getByRole('form', { name: 'Block a car for maintenance' });

  // The London Range Rover is on rent today.
  await form.getByLabel('Car').selectOption({ label: "Range Rover Sport — London King's Cross" });
  await form.getByRole('button', { name: 'Add block' }).click();
  await expect(form.getByText('That overlaps an existing booking or maintenance block.')).toBeVisible();

  await form.getByLabel('Car').selectOption({ label: 'BMW iX — Lyon Part-Dieu' });
  await form.getByLabel('Reason').fill('Brake check');
  await form.getByRole('button', { name: 'Add block' }).click();
  await expect(form.getByText('Maintenance block added.')).toBeVisible();

  const blocks = page.getByRole('region', { name: 'Maintenance in this period' });
  await expect(blocks.getByText('BMW iX · Brake check')).toBeVisible();
  await expect(page.getByRole('img', { name: /^BMW iX: Maintenance: Brake check/ })).toBeVisible();

  await blocks.getByRole('button', { name: 'Remove maintenance for BMW iX' }).click();
  await expect(blocks.getByText('BMW iX · Brake check')).toHaveCount(0);
});

test('settings: a category price flows to the fleet; delivery fees save per branch', async ({ page, isMobile }) => {
  await page.goto('/admin/settings');
  await page.getByRole('group', { name: 'England (£)' }).getByLabel('SUV').fill('150');
  await page.getByRole('button', { name: 'Save prices' }).click();
  await expect(page.getByText('Prices saved.')).toBeVisible();

  await page.getByLabel('London Heathrow (GBP)').fill('27');
  const save = page.getByRole('button', { name: 'Save fee for London Heathrow' });
  await save.click();
  await expect(save).toHaveText('Saved.');

  // The London Range Rover uses the SUV category price.
  await nav(page, isMobile, 'Fleet');
  await expect(page.getByText('£150', { exact: true }).filter({ visible: true })).toBeVisible();
});

test('no admin page scrolls sideways', async ({ page }) => {
  for (const path of ['/admin', '/admin/bookings', '/admin/fleet', '/admin/availability', '/admin/settings']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // A string: the e2e TypeScript config has no DOM types.
    const overflow = await page.evaluate<number>('document.documentElement.scrollWidth - document.documentElement.clientWidth');
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
