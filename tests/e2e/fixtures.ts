import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';

/** Demo users created by DbInitializer when Seed:DemoData is true (README lists them). */
export const USERS = {
  admin: { username: 'admin', password: process.env.E2E_ADMIN_PASSWORD ?? 'Admin123!', home: '/' },
  manager: { username: 'sita.manager', password: 'Password1', home: '/', pin: '4821' },
  cashier: { username: 'hari.cashier', password: 'Password1', home: '/billing' },
  waiter: { username: 'ram.waiter', password: 'Password1', home: '/tables' },
  kitchen: { username: 'kitchen', password: 'Password1', home: '/kitchen' },
  storekeeper: { username: 'store', password: 'Password1', home: '/inventory' },
} as const;

export type Role = keyof typeof USERS;

export async function login(page: Page, role: Role) {
  const user = USERS[role];
  await page.goto('/login');
  await page.getByLabel('Username').fill(user.username);
  await page.getByRole('textbox', { name: 'Password' }).fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL((url) => url.pathname === user.home);
}

/** Fails on serious or critical axe violations (design gate for POS, billing and KDS). */
export async function expectNoSeriousA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

export const test = base;
export { expect };

/** Seats guests at the first available table in any area and returns the new order's id. */
export async function openTableOrder(page: Page): Promise<number> {
  await page.goto('/tables');
  const available = page.getByRole('button', { name: /^Table \w+, Available$/ });
  // area pills show only when the outlet has more than one area
  const tabs = page.getByRole('group', { name: 'Area' }).getByRole('button');
  await expect(page.getByRole('heading', { name: 'Floor plan' })).toBeVisible();
  for (let i = 0; i < (await tabs.count()); i++) {
    await tabs.nth(i).click();
    if (
      await available
        .first()
        .isVisible()
        .catch(() => false)
    )
      break;
  }
  if (
    !(await available
      .first()
      .isVisible()
      .catch(() => false))
  ) {
    // Every table is busy from earlier runs: free one that is waiting for cleaning.
    const cleaning = page.getByRole('button', { name: /^Table \w+, Cleaning$/ }).first();
    for (let i = 0; i < (await tabs.count()) && !(await cleaning.isVisible().catch(() => false)); i++)
      await tabs.nth(i).click();
    await cleaning.click();
    await page.getByRole('button', { name: 'Mark cleaned' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  }
  await available.first().click();
  await page.getByRole('button', { name: 'Open order' }).click();
  await page.waitForURL(/\/orders\/\d+$/);
  return Number(new URL(page.url()).pathname.split('/').pop());
}

/** Waiter flow: seat a table, add 2 × Chicken Momo and 1 × Coke, send the KOT and request the bill. Returns the order number label. */
export async function placeDineInOrder(page: Page): Promise<string> {
  await openTableOrder(page);
  const heading = await page.getByRole('heading', { level: 1 }).innerText();
  const orderNo = /#\d+/.exec(heading)![0];
  await page.getByRole('button', { name: /^Chicken Momo #101/ }).click();
  await page.getByRole('button', { name: /^Chicken Momo #101/ }).click();
  await page.getByRole('button', { name: /^Drinks/ }).click();
  await page.getByRole('button', { name: /^Coke #503/ }).click();
  // 560 + 120; 10% service charge on momo only = 56; VAT 13% on 736 = 95.68; rounded to the rupee.
  await expect(page.getByText('Estimated total').locator('..')).toContainText('Rs. 832.00');
  await page.getByRole('button', { name: 'Send KOT' }).click();
  await expect(page.getByText('KOT sent')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Sent to kitchen' })).toContainText('Chicken Momo');
  await page.getByRole('button', { name: 'Request bill' }).click();
  await expect(page.getByRole('button', { name: 'Bill requested' })).toBeDisabled();
  return orderNo;
}

/** Cashier: makes sure a shift is open (payments need one). */
export async function ensureShift(page: Page) {
  await page.goto('/shifts');
  const open = page.getByRole('button', { name: 'Open shift' });
  await expect(open.or(page.getByRole('button', { name: 'Close shift' })).first()).toBeVisible();
  if (await open.isVisible()) {
    await page.getByRole('textbox', { name: /Opening cash/ }).fill('5000');
    await open.click();
    await expect(page.getByRole('button', { name: 'Close shift' })).toBeVisible();
  }
}

/** Cashier: generates one bill for the order and lands on the bill page with Rs. 832.00 due. */
export async function generateBill(page: Page, orderNo: string) {
  await page.goto('/billing');
  await page.getByRole('option', { name: new RegExp(orderNo) }).click();
  await page
    .getByRole('button', { name: /Generate bill/ })
    .first()
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Generate bill/ })
    .click();
  await page.waitForURL(/\/billing\/\d+$/);
  await expect(page.getByText('Balance due').locator('..')).toContainText('Rs. 832.00');
}

/** Cashier: rings up a takeaway (no table needed), sends the KOT and generates its bill. */
export async function takeawayBill(page: Page) {
  await page.goto('/orders/new?type=takeaway');
  await page.getByRole('button', { name: 'Start order' }).click();
  await page.waitForURL(/\/orders\/\d+$/);
  await page.getByRole('button', { name: /^Veg Momo #102/ }).click();
  await page.getByRole('button', { name: 'Send KOT' }).click();
  await expect(page.getByText('KOT sent')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Sent to kitchen' })).toContainText('Veg Momo');
  // From the order screen a cashier generates one bill directly (splits are made from the billing queue).
  await page.getByRole('button', { name: 'Generate bill' }).click();
  await page.waitForURL(/\/billing\/\d+$/);
  await expect(page.getByText('Unpaid', { exact: true })).toBeVisible();
}
