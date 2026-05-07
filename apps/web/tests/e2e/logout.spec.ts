import { test, expect } from './fixtures/auth.fixture';

test.describe('Logout', () => {
  test('User can logout successfully', async ({ authenticatedPage: page }) => {
    page.on('console', msg => console.log('BROWSER:', msg.text()));
    // 1. Check we are on dashboard
    // PageHeader and TopBar both have h1 - scope to main content
    await expect(page.locator('main h1, main h2').first()).toBeVisible({ timeout: 15000 });

    // 2. Click profile/logout
    // Header.tsx has button with "Người quản trị"
    const profileButton = page.getByRole('button', { name: /Người quản trị/i });
    await profileButton.click();
    
    // 3. Click Logout link in dropdown
    const logoutButton = page.getByRole('menuitem', { name: /Đăng xuất/i });
    await logoutButton.click();
    
    // 4. Verify redirected to login page
    await expect(page).toHaveURL(/\/dang-nhap/);
    await expect(page.locator('h1').first()).toContainText('SPX Express WMS');
  });

  test('Protected routes redirect to login when unauthenticated', async ({ page }) => {
    // 1. Ensure clean state (no token in session storage)
    await page.goto('/');
    await page.evaluate(() => {
      window.sessionStorage.clear();
      window.localStorage.clear();
    });

    // 2. Try to access dashboard
    await page.goto('/dashboard');

    // 3. Should redirect to login
    await expect(page).toHaveURL(/\/dang-nhap/);
  });
});
