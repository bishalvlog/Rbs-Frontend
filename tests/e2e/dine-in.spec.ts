import {
  ensureShift,
  takeawayBill,
  expect,
  expectNoSeriousA11yViolations,
  generateBill,
  login,
  placeDineInOrder,
  test,
} from './fixtures';

test('dine-in: order, KOT to the kitchen, bill, pay cash with change', async ({ browser, page }) => {
  await login(page, 'waiter');
  const orderNo = await placeDineInOrder(page);
  await expectNoSeriousA11yViolations(page);

  // The kitchen display shows the KOT for this order.
  const kitchenContext = await browser.newContext();
  const kitchen = await kitchenContext.newPage();
  await login(kitchen, 'kitchen');
  const kot = kitchen.getByRole('article').filter({ hasText: orderNo }).filter({ hasText: 'Chicken Momo' });
  await expect(kot).toBeVisible();
  await expectNoSeriousA11yViolations(kitchen);
  await kot.getByRole('button', { name: 'Start' }).click();
  await expect(
    kitchen
      .getByRole('region', { name: /^Preparing/ })
      .getByRole('article')
      .filter({ hasText: orderNo })
      .first(),
  ).toBeVisible();
  await kitchenContext.close();

  await page.context().clearCookies();
  await login(page, 'cashier');
  await ensureShift(page);
  await generateBill(page, orderNo);
  await expectNoSeriousA11yViolations(page);

  await page.getByRole('button', { name: 'Rs. 1,000.00' }).click();
  await expect(page.getByText('Change due').locator('..')).toContainText('Rs. 168.00');
  await page.getByRole('button', { name: /Pay and print/ }).click();
  await expect(page.getByText('Paid', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('list', { name: 'Payments' })).toContainText('change Rs. 168.00');
  await expect(page.getByText('Balance due').locator('..')).toContainText('Rs. 0.00');
});

test('split tender: part by card with a reference, the rest in cash', async ({ page }) => {
  await login(page, 'waiter');
  const orderNo = await placeDineInOrder(page);
  await page.context().clearCookies();
  await login(page, 'cashier');
  await ensureShift(page);
  await generateBill(page, orderNo);

  await page.getByRole('radio', { name: 'Card' }).click();
  await page.getByRole('textbox', { name: 'Amount' }).fill('500');
  // A card payment needs the approval or transaction id before it can be added.
  await expect(page.getByRole('button', { name: 'Add payment' })).toBeDisabled();
  await page.getByRole('textbox', { name: /Reference no/ }).fill('APR123456');
  await page.getByRole('button', { name: 'Add payment' }).click();
  await expect(page.getByText('Balance due').locator('..')).toContainText('Rs. 332.00');

  await page.getByRole('radio', { name: 'Cash' }).click();
  await page.getByRole('textbox', { name: 'Cash received' }).fill('332');
  await page.getByRole('button', { name: /Pay and print/ }).click();
  await expect(page.getByText('Balance due').locator('..')).toContainText('Rs. 0.00');
  const payments = page.getByRole('list', { name: 'Payments' });
  await expect(payments).toContainText('Card');
  await expect(payments).toContainText('Cash');
});

test('void a bill needs a reason and a manager PIN', async ({ page }) => {
  await login(page, 'cashier');
  await ensureShift(page);
  await takeawayBill(page);

  await page.getByRole('button', { name: 'Void bill' }).click();
  const confirm = page.getByRole('dialog');
  await expect(confirm.getByRole('button', { name: 'Void bill' })).toBeDisabled();
  await confirm.getByLabel('Reason').fill('Wrong table billed');
  await confirm.getByRole('button', { name: 'Void bill' }).click();

  const pin = page.getByRole('dialog', { name: 'Manager approval' });
  await pin.getByRole('button', { name: /Sita Shrestha/ }).click();
  await pin.getByRole('textbox', { name: 'PIN' }).fill('0000');
  await pin.getByRole('button', { name: 'Approve' }).click();
  await expect(pin.getByText('Incorrect PIN.')).toBeVisible();

  await pin.getByRole('textbox', { name: 'PIN' }).fill('4821');
  await pin.getByRole('button', { name: 'Approve' }).click();
  await expect(pin).toBeHidden();
  await expect(
    page
      .getByText('Void', { exact: true })
      .or(page.getByText('Voided', { exact: true }))
      .first(),
  ).toBeVisible();
});
