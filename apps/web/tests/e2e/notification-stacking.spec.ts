import { test, expect } from './fixtures/auth.fixture';
import { seedModules } from './utils/seed';

test.describe('Notification Stacking', () => {
  test.beforeAll(async ({ request }) => {
    const loginRes = await request.post('http://localhost:3001/api/v1/auth/login', {
      data: { username: 'admin', password: 'admin123' }
    });
    const resBody = await loginRes.json();
    await seedModules(resBody.data.token);
  });

  test('Notifications stack when multiple events occur', async ({ authenticatedPage: page }) => {
    await page.goto('/modules');
    
    // Trigger 3 "Duplicate Slug" errors by submitting same invalid form 3 times
    await page.getByRole('button', { name: 'Thêm mới' }).click();
    await page.locator('#slug').fill('inventory'); // Existing slug
    await page.locator('#displayNameVi').fill('Test Stacking');
    await page.locator('#routePath').fill('/test-stack');
    
    const saveButton = page.getByRole('button', { name: /^Lưu|Đang lưu/ });
    
    // Click 3 times, waiting for each to finish (since button is disabled during loading)
    await saveButton.click();
    await expect(saveButton).toBeEnabled();
    await saveButton.click();
    await expect(saveButton).toBeEnabled();
    await saveButton.click();
    await expect(saveButton).toBeEnabled();
    
    // Verify 3 notifications are visible.
    // Use locator that targets toast description text (not ARIA live region)
    const toasts = page.locator('[data-radix-toast-description], .text-sm.opacity-90').filter({ hasText: 'Mã mô-đun đã tồn tại' });
    await expect(toasts).toHaveCount(3);
  });

  test('Notifications fade out after 5 seconds', async ({ authenticatedPage: page }) => {
    await page.goto('/modules');
    
    await page.getByRole('button', { name: 'Thêm mới' }).click();
    await page.locator('#slug').fill('inventory');
    await page.getByRole('button', { name: /^Lưu|Đang lưu/ }).click();
    
    // Verify toast is there (scope to visible toast div, not ARIA live region)
    await expect(page.locator('.text-sm.opacity-90').filter({ hasText: 'Mã mô-đun đã tồn tại' }).first()).toBeVisible({ timeout: 5000 });
    
    // Wait for 6 seconds (store says 5s)
    await page.waitForTimeout(6000);
    
    // Verify toast is gone
    await expect(page.locator('.text-sm.opacity-90').filter({ hasText: 'Mã mô-đun đã tồn tại' }).first()).not.toBeVisible({ timeout: 2000 });
  });

  test('Manual dismiss works immediately', async ({ authenticatedPage: page }) => {
    await page.goto('/modules');
    
    await page.getByRole('button', { name: 'Thêm mới' }).click();
    await page.locator('#slug').fill('inventory');
    await page.getByRole('button', { name: /^Lưu|Đang lưu/ }).click();
    
    // Click close button on the toast
    // ToastClose has toast-close attribute
    const closeButton = page.locator('button[toast-close]').first();
    await closeButton.click();
    
    // Verify toast is gone (scope to visible toast div)
    await expect(page.locator('.text-sm.opacity-90').filter({ hasText: 'Mã mô-đun đã tồn tại' }).first()).not.toBeVisible({ timeout: 2000 });
  });
});
