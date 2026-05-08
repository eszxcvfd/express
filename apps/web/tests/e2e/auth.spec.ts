import { test, expect } from './fixtures/auth.fixture';

test.describe('Auth: Login / Logout', () => {
  test('Successful login redirects to dashboard', async ({ page }) => {
    await page.goto('/dang-nhap');
    await page.fill('input[type="text"]', 'admin');
    await page.fill('input[type="password"]', 'admin123');
    await page.getByRole('button', { name: /^Đăng nhập$/ }).click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
  });

  test('Wrong password shows Vietnamese error message', async ({ page }) => {
    await page.goto('/dang-nhap');
    await page.fill('input[type="text"]', 'admin');
    await page.fill('input[type="password"]', 'wrong-password');
    await page.getByRole('button', { name: /^Đăng nhập$/ }).click();
    // Error banner should appear with Vietnamese text
    const errorBanner = page.locator('[class*="red"]').filter({ hasText: /đăng nhập|mật khẩu|không đúng|thất bại/i });
    await expect(errorBanner).toBeVisible({ timeout: 5000 });
  });

  test('Unauthenticated access to protected route redirects to login', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/dang-nhap/);
  });

  test('Authenticated user can logout', async ({ authenticatedPage: page }) => {
    const profileButton = page.getByRole('button', { name: /Người quản trị/i });
    await profileButton.click();
    const logoutButton = page.getByRole('menuitem', { name: /Đăng xuất/i });
    await logoutButton.click();
    await expect(page).toHaveURL(/\/dang-nhap/);
  });
});
