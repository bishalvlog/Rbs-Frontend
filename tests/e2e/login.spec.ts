import { expect, login, test, USERS, type Role } from './fixtures';

test.describe('sign in per role', () => {
  for (const role of Object.keys(USERS) as Role[]) {
    test(`${role} lands on their home screen`, async ({ page }) => {
      await login(page, role);
      await expect(page.getByRole('main')).toBeVisible();
    });
  }

  test('wrong password shows an error and stays on the login page', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Username').fill('no.such.user');
    await page.getByRole('textbox', { name: 'Password' }).fill('WrongPass1');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert').or(page.locator('[data-sonner-toast]')).first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});
