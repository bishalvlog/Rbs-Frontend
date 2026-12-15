import { ensureShift, login, test as setup } from './fixtures';

// Orders and payments need an open cashier shift at the outlet (business rule), so open one before the flows run.
setup('cashier shift is open', async ({ page }) => {
  await login(page, 'cashier');
  await ensureShift(page);
});
