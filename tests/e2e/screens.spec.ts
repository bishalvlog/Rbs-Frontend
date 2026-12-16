import { expect, login, test } from './fixtures';

/** Every back-office and POS screen opens without hitting the error page (admin has every permission). */
const SCREENS = [
  '/',
  '/tables',
  '/orders/new',
  '/billing',
  '/kitchen',
  '/profile',
  '/bills',
  '/shifts',
  '/customers',
  '/reservations',
  '/menu',
  '/inventory',
  '/inventory/adjustments',
  '/purchasing/suppliers',
  '/purchasing/orders',
  '/purchasing/orders/new',
  '/reports/daily-sales',
  '/reports/sales-vat-register',
  '/reports/stock-current',
  '/settings/general',
  '/settings/branding',
  '/settings/tables',
  '/settings/kitchen-stations',
  '/settings/taxes',
  '/settings/discounts',
  '/settings/printers',
  '/settings/new-outlet',
  '/settings/users',
  '/settings/roles',
  '/settings/staff',
  '/settings/audit-log',
  '/settings/navigation',
  '/settings/reports',
  // old bookmarks redirect to their settings section
  '/admin/outlet',
  '/admin/audit',
];

test('every screen opens for an admin', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await login(page, 'admin');
  for (const path of SCREENS) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first(), path).toBeVisible();
    await expect(page.getByText('Something went wrong'), path).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('unknown addresses show not found', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('a waiter cannot open admin screens', async ({ page }) => {
  await login(page, 'waiter');
  await page.goto('/admin/users');
  await expect(page.getByRole('heading', { name: "You don't have permission" })).toBeVisible();
  await page.goto('/settings/navigation');
  await expect(page.getByRole('heading', { name: "You don't have permission" })).toBeVisible();
});
